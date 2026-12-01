from django.core.management.base import BaseCommand

from clinica.crypto import encrypt_cpf, hash_cpf_for_index, mask_cpf
from clinica.models import Agendamento, Atividade, Pet, Tutor, Usuario


class Command(BaseCommand):
    help = "Popula o banco de dados da Clínica Verde Vida com >= 3 registros coerentes por tabela."

    def handle(self, *args, **options):
        if Usuario.objects.count() == 0:
            Usuario.objects.bulk_create(
                [
                    Usuario(
                        nome="Dra. Camila Mendes",
                        email="camila@verdevida.vet.br",
                        cargo="Médica Veterinária Responsável",
                        senha_hash="UNCLAIMED",
                    ),
                    Usuario(
                        nome="Dr. Rafael Tavares",
                        email="rafael@verdevida.vet.br",
                        cargo="Veterinário Clínico",
                        senha_hash="UNCLAIMED",
                    ),
                    Usuario(
                        nome="Juliana Rocha",
                        email="juliana@verdevida.vet.br",
                        cargo="Coordenação e Atendimento",
                        senha_hash="UNCLAIMED",
                    ),
                ]
            )

        if Tutor.objects.count() == 0:
            tutores_data = [
                ("Mariana Almeida Costa", "52998224725", "(11) 98432-1904", "mariana.costa@exemplo.com.br", "Rua das Acácias, 412 — Jardim Paulista, São Paulo/SP"),
                ("Lucas Henrique Ferreira", "11144477735", "(11) 97210-4488", "lucas.ferreira@exemplo.com.br", "Alameda Campinas, 890, Apto 54 — Bela Vista, São Paulo/SP"),
                ("Beatriz Nogueira Vasconcelos", "39053344705", "(11) 99105-7731", "beatriz.vasconcelos@exemplo.com.br", "Av. Higienópolis, 275 — Higienópolis, São Paulo/SP"),
                ("Eduardo Pinheiro Lima", "84216593089", "(11) 96388-5012", "eduardo.lima@exemplo.com.br", "Rua Mourato Coelho, 1180 — Pinheiros, São Paulo/SP"),
            ]
            tutores = []
            for nome, cpf, tel, email, end in tutores_data:
                tutores.append(
                    Tutor.objects.create(
                        nome=nome,
                        cpf_criptografado=encrypt_cpf(cpf),
                        cpf_hash=hash_cpf_for_index(cpf),
                        cpf_mascarado=mask_cpf(cpf),
                        telefone=tel,
                        email=email,
                        endereco=end,
                    )
                )

            p1 = Pet.objects.create(tutor=tutores[0], nome="Bento", especie="Cão", raca="Golden Retriever", sexo="Macho", data_nascimento="2022-04-12", peso=31.4, observacoes="Vacinação anual em dia.")
            p2 = Pet.objects.create(tutor=tutores[0], nome="Amora", especie="Gato", raca="Siamês (SRD)", sexo="Fêmea", data_nascimento="2024-02-20", peso=4.1, observacoes="Gosta de ambiente silencioso.")
            p3 = Pet.objects.create(tutor=tutores[1], nome="Thor", especie="Cão", raca="Dachshund", sexo="Macho", data_nascimento="2021-08-03", peso=8.6, observacoes="Acompanhamento de coluna lombar.")
            p4 = Pet.objects.create(tutor=tutores[2], nome="Mel", especie="Gato", raca="Persa", sexo="Fêmea", data_nascimento="2020-11-18", peso=3.8, observacoes="Controle renal semestral.")
            p5 = Pet.objects.create(tutor=tutores[3], nome="Pipoca", especie="Cão", raca="Beagle", sexo="Fêmea", data_nascimento="2023-07-25", peso=11.2, observacoes="Vermifugação trimestral.")

            Agendamento.objects.bulk_create(
                [
                    Agendamento(tutor=tutores[0], pet=p1, data_consulta="2026-11-24", horario="10:00", tipo_atendimento="Consulta Clínica", observacoes="Avaliação dermatológica preventiva.", status="Concluída"),
                    Agendamento(tutor=tutores[0], pet=p2, data_consulta="2026-12-03", horario="09:30", tipo_atendimento="Vacinação", observacoes="Reforço anual quádrupla felina.", status="Confirmada"),
                    Agendamento(tutor=tutores[1], pet=p3, data_consulta="2026-12-08", horario="14:30", tipo_atendimento="Consulta Clínica", observacoes="Revisão ortopédica de rotina.", status="Agendada"),
                    Agendamento(tutor=tutores[2], pet=p4, data_consulta="2026-12-18", horario="11:00", tipo_atendimento="Exame Laboratorial", observacoes="Perfil bioquímico renal.", status="Confirmada"),
                    Agendamento(tutor=tutores[3], pet=p5, data_consulta="2027-01-12", horario="15:00", tipo_atendimento="Retorno", observacoes="Reavaliação alimentar.", status="Agendada"),
                ]
            )

            Atividade.objects.bulk_create(
                [
                    Atividade(usuario_nome="Dra. Camila Mendes", acao="Concluiu consulta", entidade="Agendamento", detalhe="Atendimento de Bento"),
                    Atividade(usuario_nome="Juliana Rocha", acao="Confirmou horário", entidade="Agendamento", detalhe="Vacinação de Amora"),
                    Atividade(usuario_nome="Dr. Rafael Tavares", acao="Atualizou prontuário", entidade="Pet", detalhe="Registro preventivo de Mel"),
                ]
            )

        self.stdout.write(self.style.SUCCESS("Seed da Clínica Verde Vida concluído com sucesso."))
