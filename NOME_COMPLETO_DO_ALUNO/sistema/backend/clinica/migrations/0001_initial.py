from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Usuario",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("nome", models.CharField(max_length=120)),
                ("email", models.EmailField(max_length=160, unique=True)),
                ("cargo", models.CharField(default="Médica Veterinária", max_length=100)),
                ("senha_hash", models.CharField(max_length=255)),
                ("data_criacao", models.DateTimeField(auto_now_add=True)),
            ],
            options={"db_table": "usuarios", "ordering": ["id"]},
        ),
        migrations.CreateModel(
            name="Tutor",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("nome", models.CharField(max_length=150)),
                ("cpf_criptografado", models.TextField()),
                ("cpf_hash", models.CharField(max_length=64, unique=True)),
                ("cpf_mascarado", models.CharField(max_length=18)),
                ("telefone", models.CharField(max_length=24)),
                ("email", models.EmailField(max_length=160)),
                ("endereco", models.TextField()),
                ("data_cadastro", models.DateTimeField(auto_now_add=True)),
            ],
            options={"db_table": "tutores", "ordering": ["-id"]},
        ),
        migrations.CreateModel(
            name="Atividade",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("usuario_nome", models.CharField(max_length=120)),
                ("acao", models.CharField(max_length=80)),
                ("entidade", models.CharField(max_length=60)),
                ("detalhe", models.TextField()),
                ("criado_em", models.DateTimeField(auto_now_add=True)),
            ],
            options={"db_table": "atividades", "ordering": ["-id"]},
        ),
        migrations.CreateModel(
            name="Sessao",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("token_hash", models.CharField(max_length=64, unique=True)),
                ("criado_em", models.DateTimeField(auto_now_add=True)),
                ("expira_em", models.DateTimeField()),
                (
                    "usuario",
                    models.ForeignKey(
                        db_column="usuario_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="sessoes",
                        to="clinica.usuario",
                    ),
                ),
            ],
            options={"db_table": "sessoes", "ordering": ["-criado_em"]},
        ),
        migrations.CreateModel(
            name="Pet",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("nome", models.CharField(max_length=100)),
                ("especie", models.CharField(max_length=60)),
                ("raca", models.CharField(max_length=80)),
                ("sexo", models.CharField(choices=[("Macho", "Macho"), ("Fêmea", "Fêmea")], max_length=10)),
                ("data_nascimento", models.DateField()),
                ("peso", models.DecimalField(decimal_places=2, max_digits=6)),
                ("observacoes", models.TextField(blank=True, default="")),
                (
                    "tutor",
                    models.ForeignKey(
                        db_column="tutor_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="pets",
                        to="clinica.tutor",
                    ),
                ),
            ],
            options={"db_table": "pets", "ordering": ["-id"]},
        ),
        migrations.CreateModel(
            name="Agendamento",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("data_consulta", models.DateField()),
                ("horario", models.CharField(max_length=5)),
                ("tipo_atendimento", models.CharField(max_length=80)),
                ("observacoes", models.TextField(blank=True, default="")),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("Agendada", "Agendada"),
                            ("Confirmada", "Confirmada"),
                            ("Concluída", "Concluída"),
                            ("Cancelada", "Cancelada"),
                        ],
                        default="Agendada",
                        max_length=20,
                    ),
                ),
                (
                    "pet",
                    models.ForeignKey(
                        db_column="pet_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="agendamentos",
                        to="clinica.pet",
                    ),
                ),
                (
                    "tutor",
                    models.ForeignKey(
                        db_column="tutor_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="agendamentos",
                        to="clinica.tutor",
                    ),
                ),
            ],
            options={"db_table": "agendamentos", "ordering": ["data_consulta", "horario"]},
        ),
    ]
