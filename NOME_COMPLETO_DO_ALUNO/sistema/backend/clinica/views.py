import hmac
import os
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .crypto import (
    decrypt_cpf,
    encrypt_cpf,
    format_cpf,
    generate_session_token,
    hash_cpf_for_index,
    hash_session_token,
    is_encryption_key_configured,
    mask_cpf,
)
from .models import Agendamento, Atividade, Pet, Sessao, Tutor, Usuario
from .serializers import (
    AgendamentoSerializer,
    AtividadeSerializer,
    PetSerializer,
    TutorListSerializer,
    TutorWriteSerializer,
    UsuarioSerializer,
)


def _get_session_ttl_minutes() -> int:
    try:
        ttl = int(os.environ.get("SESSION_TTL_MINUTES", "30"))
        return max(1, min(ttl, 1440))
    except ValueError:
        return 30


def _is_initial_setup_required() -> bool:
    if os.environ.get("ADMIN_PASSCODE", "").strip():
        return False
    return not Usuario.objects.exclude(senha_hash="UNCLAIMED").exclude(senha_hash="").exists()


def _create_session(usuario: Usuario) -> dict:
    ttl_minutes = _get_session_ttl_minutes()
    token = generate_session_token()
    token_hash = hash_session_token(token)
    expires_at = timezone.now() + timedelta(minutes=ttl_minutes)

    Sessao.objects.filter(expira_em__lte=timezone.now()).delete()
    Sessao.objects.create(usuario=usuario, token_hash=token_hash, expira_em=expires_at)

    return {
        "token": token,
        "user": UsuarioSerializer(usuario).data,
        "expiresAt": expires_at.isoformat(),
        "ttlMinutes": ttl_minutes,
    }


def _log_activity(usuario_nome: str, acao: str, entidade: str, detalhe: str) -> None:
    Atividade.objects.create(
        usuario_nome=usuario_nome, acao=acao, entidade=entidade, detalhe=detalhe
    )


class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "verde-vida-django-api"})


class AuthStatusView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        needs_setup = _is_initial_setup_required()
        staff = (
            list(Usuario.objects.values("id", "nome", "email", "cargo"))
            if needs_setup
            else []
        )
        return Response(
            {
                "needsInitialSetup": needs_setup,
                "unclaimedStaff": staff,
                "encryptionKeyConfigured": is_encryption_key_configured(),
            }
        )


class AuthSetupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not _is_initial_setup_required():
            return Response(
                {
                    "error": "A configuração inicial de acesso já foi concluída. Utilize o login padrão."
                },
                status=status.HTTP_409_CONFLICT,
            )

        email = str(request.data.get("email", "")).strip().lower()
        password = str(request.data.get("password", ""))
        nome = str(request.data.get("nome", "")).strip() or "Administrador da Clínica"

        if not email or "@" not in email or len(password) < 6:
            return Response(
                {"error": "Informe um e-mail válido e senha com no mínimo 6 caracteres."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        usuario = Usuario.objects.filter(email__iexact=email).first()
        hashed = make_password(password)
        if usuario:
            usuario.senha_hash = hashed
            usuario.save(update_fields=["senha_hash"])
        else:
            usuario = Usuario.objects.create(
                nome=nome, email=email, cargo="Gestão Clínica", senha_hash=hashed
            )

        _log_activity(
            usuario.nome,
            "Ativou credencial",
            "Usuário",
            "Primeiro acesso configurado com hash seguro",
        )
        return Response(_create_session(usuario), status=status.HTTP_201_CREATED)


class AuthLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = str(request.data.get("identifier", "")).strip()
        password = str(request.data.get("password", ""))

        if not identifier or not password:
            return Response(
                {"error": "Informe seu e-mail ou nome de usuário e a senha."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        usuario = Usuario.objects.filter(
            Q(email__iexact=identifier) | Q(nome__iexact=identifier)
        ).first()
        if not usuario:
            return Response(
                {"error": "Credenciais inválidas. Verifique seu e-mail e senha."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        env_passcode = os.environ.get("ADMIN_PASSCODE", "").strip()
        if env_passcode and hmac.compare_digest(password, env_passcode):
            return Response(_create_session(usuario))

        if usuario.senha_hash == "UNCLAIMED":
            return Response(
                {
                    "error": 'Acesso ainda não ativado. Utilize a aba "Primeiro Acesso" para definir sua senha.'
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not check_password(password, usuario.senha_hash):
            return Response(
                {"error": "Credenciais inválidas. Verifique seu e-mail e senha."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        return Response(_create_session(usuario))


class AuthForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        if not email or "@" not in email:
            return Response(
                {"error": "Informe um endereço de e-mail válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        has_mail = bool(os.environ.get("RESEND_API_KEY", "").strip())
        return Response(
            {
                "message": (
                    "Se o e-mail estiver cadastrado, enviaremos as instruções de redefinição."
                    if has_mail
                    else "Solicitação registrada. Configure RESEND_API_KEY no servidor para envio automático de e-mails."
                ),
                "mailConfigured": has_mail,
            }
        )


class AuthMeView(APIView):
    def get(self, request):
        return Response({"user": UsuarioSerializer(request.user).data})


class AuthLogoutView(APIView):
    def post(self, request):
        if request.auth:
            request.auth.delete()
        return Response({"message": "Sessão encerrada com segurança."})


class DashboardView(APIView):
    def get(self, request):
        now = timezone.localdate()
        proximas = Agendamento.objects.select_related("tutor", "pet").filter(
            status__in=["Agendada", "Confirmada"]
        ).order_by("data_consulta", "horario")[:6]

        atividades = Atividade.objects.all()[:8]

        return Response(
            {
                "stats": {
                    "totalTutores": Tutor.objects.count(),
                    "totalPets": Pet.objects.count(),
                    "consultasAgendadas": Agendamento.objects.filter(
                        status__in=["Agendada", "Confirmada"]
                    ).count(),
                    "consultasMesAtual": Agendamento.objects.filter(
                        data_consulta__year=now.year, data_consulta__month=now.month
                    ).count(),
                },
                "proximasConsultas": AgendamentoSerializer(proximas, many=True).data,
                "atividadesRecentes": AtividadeSerializer(atividades, many=True).data,
            }
        )


class TutorListCreateView(APIView):
    def get(self, request):
        q = str(request.query_params.get("q", "")).strip()
        qs = Tutor.objects.annotate(pets_count=Count("pets"))
        if q:
            qs = qs.filter(
                Q(nome__icontains=q)
                | Q(email__icontains=q)
                | Q(telefone__icontains=q)
                | Q(endereco__icontains=q)
            ).order_by("nome")
        else:
            qs = qs.order_by("-id")
        return Response({"tutores": TutorListSerializer(qs, many=True).data})

    def post(self, request):
        serializer = TutorWriteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Dados inválidos para cadastro de tutor.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = serializer.validated_data
        cpf_digits = data.get("cpf", "")
        if not cpf_digits:
            return Response(
                {"error": "O CPF é obrigatório para cadastrar um novo tutor."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cpf_hash = hash_cpf_for_index(cpf_digits)
        if Tutor.objects.filter(cpf_hash=cpf_hash).exists():
            return Response(
                {"error": "Já existe um tutor cadastrado com este CPF."},
                status=status.HTTP_409_CONFLICT,
            )

        tutor = Tutor.objects.create(
            nome=data["nome"].strip(),
            cpf_criptografado=encrypt_cpf(cpf_digits),
            cpf_hash=cpf_hash,
            cpf_mascarado=mask_cpf(cpf_digits),
            telefone=data["telefone"],
            email=data["email"].lower(),
            endereco=data["endereco"].strip(),
        )
        _log_activity(request.user.nome, "Cadastrou tutor", "Tutor", tutor.nome)
        return Response(
            {"tutor": TutorListSerializer(tutor).data}, status=status.HTTP_201_CREATED
        )


class TutorDetailView(APIView):
    def put(self, request, pk: int):
        tutor = Tutor.objects.filter(pk=pk).first()
        if not tutor:
            return Response({"error": "Tutor não encontrado."}, status=status.HTTP_404_NOT_FOUND)

        serializer = TutorWriteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Dados inválidos para atualização.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = serializer.validated_data
        cpf_digits = data.get("cpf", "")
        if cpf_digits:
            next_hash = hash_cpf_for_index(cpf_digits)
            if Tutor.objects.filter(cpf_hash=next_hash).exclude(pk=tutor.pk).exists():
                return Response(
                    {"error": "Este CPF já pertence a outro tutor cadastrado."},
                    status=status.HTTP_409_CONFLICT,
                )
            tutor.cpf_criptografado = encrypt_cpf(cpf_digits)
            tutor.cpf_hash = next_hash
            tutor.cpf_mascarado = mask_cpf(cpf_digits)

        tutor.nome = data["nome"].strip()
        tutor.telefone = data["telefone"]
        tutor.email = data["email"].lower()
        tutor.endereco = data["endereco"].strip()
        tutor.save()

        _log_activity(request.user.nome, "Atualizou tutor", "Tutor", tutor.nome)
        tutor_annotated = Tutor.objects.annotate(pets_count=Count("pets")).get(pk=tutor.pk)
        return Response({"tutor": TutorListSerializer(tutor_annotated).data})

    def delete(self, request, pk: int):
        tutor = Tutor.objects.filter(pk=pk).first()
        if not tutor:
            return Response({"error": "Tutor não encontrado."}, status=status.HTTP_404_NOT_FOUND)
        nome = tutor.nome
        tutor.delete()
        _log_activity(request.user.nome, "Removeu tutor", "Tutor", nome)
        return Response({"message": "Tutor e vínculos removidos com sucesso."})


class TutorRevealCpfView(APIView):
    def get(self, request, pk: int):
        tutor = Tutor.objects.filter(pk=pk).first()
        if not tutor:
            return Response({"error": "Tutor não encontrado."}, status=status.HTTP_404_NOT_FOUND)
        try:
            digits = decrypt_cpf(tutor.cpf_criptografado)
            return Response({"cpf": format_cpf(digits)})
        except Exception:
            return Response(
                {
                    "error": "Não foi possível descriptografar este CPF com a CPF_ENCRYPTION_KEY atual."
                },
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )


class PetListCreateView(APIView):
    def get(self, request):
        q = str(request.query_params.get("q", "")).strip()
        tutor_id = request.query_params.get("tutorId")
        qs = Pet.objects.select_related("tutor").all()
        if tutor_id and tutor_id.isdigit():
            qs = qs.filter(tutor_id=int(tutor_id))
        if q:
            qs = qs.filter(
                Q(nome__icontains=q)
                | Q(especie__icontains=q)
                | Q(raca__icontains=q)
                | Q(tutor__nome__icontains=q)
            )
        return Response({"pets": PetSerializer(qs.order_by("-id"), many=True).data})

    def post(self, request):
        serializer = PetSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {
                    "error": "Regra obrigatória: todo pet deve estar vinculado a um tutor e ter dados válidos.",
                    "details": serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        pet = serializer.save()
        _log_activity(
            request.user.nome,
            "Cadastrou pet",
            "Pet",
            f"{pet.nome} ({pet.especie}) — Tutor: {pet.tutor.nome}",
        )
        return Response({"pet": PetSerializer(pet).data}, status=status.HTTP_201_CREATED)


class PetDetailView(APIView):
    def put(self, request, pk: int):
        pet = Pet.objects.filter(pk=pk).first()
        if not pet:
            return Response({"error": "Pet não encontrado."}, status=status.HTTP_404_NOT_FOUND)
        serializer = PetSerializer(pet, data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Dados inválidos para atualizar pet.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )
        pet = serializer.save()
        _log_activity(request.user.nome, "Atualizou pet", "Pet", f"{pet.nome} ({pet.especie})")
        return Response({"pet": PetSerializer(pet).data})

    def delete(self, request, pk: int):
        pet = Pet.objects.filter(pk=pk).first()
        if not pet:
            return Response({"error": "Pet não encontrado."}, status=status.HTTP_404_NOT_FOUND)
        nome = pet.nome
        pet.delete()
        _log_activity(request.user.nome, "Removeu pet", "Pet", nome)
        return Response({"message": "Pet removido com sucesso."})


class AgendamentoListCreateView(APIView):
    def get(self, request):
        month = str(request.query_params.get("month", "")).strip()
        date_str = str(request.query_params.get("date", "")).strip()
        status_str = str(request.query_params.get("status", "")).strip()

        qs = Agendamento.objects.select_related("tutor", "pet").all()
        if len(month) == 7 and "-" in month:
            year, mon = month.split("-")
            if year.isdigit() and mon.isdigit():
                qs = qs.filter(data_consulta__year=int(year), data_consulta__month=int(mon))
        if date_str:
            qs = qs.filter(data_consulta=date_str)
        if status_str:
            qs = qs.filter(status=status_str)

        return Response(
            {
                "agendamentos": AgendamentoSerializer(
                    qs.order_by("data_consulta", "horario"), many=True
                ).data
            }
        )

    def post(self, request):
        serializer = AgendamentoSerializer(data=request.data)
        if not serializer.is_valid():
            is_conflict = "conflict" in serializer.errors
            err_msg = (
                serializer.errors["conflict"][0]
                if is_conflict
                else "Verifique os dados do agendamento."
            )
            return Response(
                {"error": err_msg, "details": serializer.errors},
                status=status.HTTP_409_CONFLICT if is_conflict else status.HTTP_400_BAD_REQUEST,
            )
        agendamento = serializer.save()
        _log_activity(
            request.user.nome,
            "Agendou consulta",
            "Agendamento",
            f"{agendamento.pet.nome} em {agendamento.data_consulta} às {agendamento.horario}",
        )
        return Response(
            {"agendamento": AgendamentoSerializer(agendamento).data},
            status=status.HTTP_201_CREATED,
        )


class AgendamentoDetailView(APIView):
    def put(self, request, pk: int):
        agendamento = Agendamento.objects.filter(pk=pk).first()
        if not agendamento:
            return Response(
                {"error": "Agendamento não encontrado."}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = AgendamentoSerializer(agendamento, data=request.data, partial=True)
        if not serializer.is_valid():
            is_conflict = "conflict" in serializer.errors
            err_msg = (
                serializer.errors["conflict"][0]
                if is_conflict
                else "Dados inválidos para atualizar agendamento."
            )
            return Response(
                {"error": err_msg, "details": serializer.errors},
                status=status.HTTP_409_CONFLICT if is_conflict else status.HTTP_400_BAD_REQUEST,
            )
        agendamento = serializer.save()
        _log_activity(
            request.user.nome,
            "Atualizou agendamento",
            "Agendamento",
            f"{agendamento.pet.nome} — {agendamento.data_consulta} às {agendamento.horario}",
        )
        return Response({"agendamento": AgendamentoSerializer(agendamento).data})

    def delete(self, request, pk: int):
        agendamento = Agendamento.objects.filter(pk=pk).first()
        if not agendamento:
            return Response(
                {"error": "Agendamento não encontrado."}, status=status.HTTP_404_NOT_FOUND
            )
        info = f"Consulta de {agendamento.data_consulta} às {agendamento.horario}"
        agendamento.delete()
        _log_activity(request.user.nome, "Excluiu agendamento", "Agendamento", info)
        return Response({"message": "Agendamento excluído com sucesso."})
