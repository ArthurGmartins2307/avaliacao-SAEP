from rest_framework import serializers

from .crypto import clean_digits, validate_cpf
from .models import Agendamento, Atividade, Pet, Tutor, Usuario


class UsuarioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Usuario
        fields = ["id", "nome", "email", "cargo", "data_criacao"]


class TutorListSerializer(serializers.ModelSerializer):
    pets_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Tutor
        fields = [
            "id",
            "nome",
            "cpf_mascarado",
            "telefone",
            "email",
            "endereco",
            "data_cadastro",
            "pets_count",
        ]


class TutorWriteSerializer(serializers.Serializer):
    nome = serializers.CharField(min_length=3, max_length=150)
    cpf = serializers.CharField(required=False, allow_blank=True)
    telefone = serializers.CharField(max_length=24)
    email = serializers.EmailField(max_length=160)
    endereco = serializers.CharField(min_length=5)

    def validate_cpf(self, value: str) -> str:
        if not value:
            return ""
        if not validate_cpf(value):
            raise serializers.ValidationError("CPF inválido. Verifique os 11 dígitos.")
        return clean_digits(value)

    def validate_telefone(self, value: str) -> str:
        digits = clean_digits(value)
        if len(digits) < 10:
            raise serializers.ValidationError("Informe um telefone válido com DDD.")
        if len(digits) == 10:
            return f"({digits[:2]}) {digits[2:6]}-{digits[6:]}"
        return f"({digits[:2]}) {digits[2:7]}-{digits[7:11]}"


class PetSerializer(serializers.ModelSerializer):
    tutor_id = serializers.PrimaryKeyRelatedField(
        queryset=Tutor.objects.all(), source="tutor"
    )
    tutor_nome = serializers.CharField(source="tutor.nome", read_only=True)
    tutor_telefone = serializers.CharField(source="tutor.telefone", read_only=True)
    peso = serializers.FloatField()

    class Meta:
        model = Pet
        fields = [
            "id",
            "tutor_id",
            "tutor_nome",
            "tutor_telefone",
            "nome",
            "especie",
            "raca",
            "sexo",
            "data_nascimento",
            "peso",
            "observacoes",
        ]

    def validate_peso(self, value: float) -> float:
        if value <= 0 or value > 250:
            raise serializers.ValidationError("O peso deve ser maior que 0 e válido em kg.")
        return value


class AgendamentoSerializer(serializers.ModelSerializer):
    tutor_id = serializers.PrimaryKeyRelatedField(
        queryset=Tutor.objects.all(), source="tutor"
    )
    pet_id = serializers.PrimaryKeyRelatedField(
        queryset=Pet.objects.all(), source="pet"
    )
    tutor_nome = serializers.CharField(source="tutor.nome", read_only=True)
    tutor_telefone = serializers.CharField(source="tutor.telefone", read_only=True)
    pet_nome = serializers.CharField(source="pet.nome", read_only=True)
    pet_especie = serializers.CharField(source="pet.especie", read_only=True)
    pet_raca = serializers.CharField(source="pet.raca", read_only=True)

    class Meta:
        model = Agendamento
        fields = [
            "id",
            "tutor_id",
            "pet_id",
            "tutor_nome",
            "tutor_telefone",
            "pet_nome",
            "pet_especie",
            "pet_raca",
            "data_consulta",
            "horario",
            "tipo_atendimento",
            "observacoes",
            "status",
        ]

    def validate(self, attrs):
        tutor = attrs.get("tutor") or (self.instance.tutor if self.instance else None)
        pet = attrs.get("pet") or (self.instance.pet if self.instance else None)
        if tutor and pet and pet.tutor_id != tutor.id:
            raise serializers.ValidationError(
                {"error": "O pet selecionado não pertence ao tutor informado."}
            )

        data_consulta = attrs.get("data_consulta") or (
            self.instance.data_consulta if self.instance else None
        )
        horario = attrs.get("horario") or (self.instance.horario if self.instance else None)
        status = attrs.get("status") or (self.instance.status if self.instance else "Agendada")

        if status != "Cancelada" and data_consulta and horario:
            conflict_qs = Agendamento.objects.filter(
                data_consulta=data_consulta, horario=horario
            ).exclude(status="Cancelada")
            if self.instance:
                conflict_qs = conflict_qs.exclude(pk=self.instance.pk)
            if conflict_qs.exists():
                raise serializers.ValidationError(
                    {
                        "conflict": f"Conflito de agenda: já existe consulta ativa em {data_consulta} às {horario}."
                    }
                )
        return attrs


class AtividadeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Atividade
        fields = ["id", "usuario_nome", "acao", "entidade", "detalhe", "criado_em"]
