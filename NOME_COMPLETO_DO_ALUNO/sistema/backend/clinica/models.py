from django.db import models


class Usuario(models.Model):
    nome = models.CharField(max_length=120)
    email = models.EmailField(max_length=160, unique=True)
    cargo = models.CharField(max_length=100, default="Médica Veterinária")
    senha_hash = models.CharField(max_length=255)
    data_criacao = models.DateTimeField(auto_now_add=True)

    @property
    def is_authenticated(self) -> bool:
        return True

    class Meta:
        db_table = "usuarios"
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.nome} ({self.email})"


class Sessao(models.Model):
    usuario = models.ForeignKey(
        Usuario, on_delete=models.CASCADE, db_column="usuario_id", related_name="sessoes"
    )
    token_hash = models.CharField(max_length=64, unique=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    expira_em = models.DateTimeField()

    class Meta:
        db_table = "sessoes"
        ordering = ["-criado_em"]


class Tutor(models.Model):
    nome = models.CharField(max_length=150)
    cpf_criptografado = models.TextField()
    cpf_hash = models.CharField(max_length=64, unique=True)
    cpf_mascarado = models.CharField(max_length=18)
    telefone = models.CharField(max_length=24)
    email = models.EmailField(max_length=160)
    endereco = models.TextField()
    data_cadastro = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "tutores"
        ordering = ["-id"]

    def __str__(self) -> str:
        return self.nome


class Pet(models.Model):
    SEXO_CHOICES = [
        ("Macho", "Macho"),
        ("Fêmea", "Fêmea"),
    ]

    tutor = models.ForeignKey(
        Tutor, on_delete=models.CASCADE, db_column="tutor_id", related_name="pets"
    )
    nome = models.CharField(max_length=100)
    especie = models.CharField(max_length=60)
    raca = models.CharField(max_length=80)
    sexo = models.CharField(max_length=10, choices=SEXO_CHOICES)
    data_nascimento = models.DateField()
    peso = models.DecimalField(max_digits=6, decimal_places=2)
    observacoes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "pets"
        ordering = ["-id"]

    def __str__(self) -> str:
        return f"{self.nome} ({self.especie})"


class Agendamento(models.Model):
    STATUS_CHOICES = [
        ("Agendada", "Agendada"),
        ("Confirmada", "Confirmada"),
        ("Concluída", "Concluída"),
        ("Cancelada", "Cancelada"),
    ]

    tutor = models.ForeignKey(
        Tutor, on_delete=models.CASCADE, db_column="tutor_id", related_name="agendamentos"
    )
    pet = models.ForeignKey(
        Pet, on_delete=models.CASCADE, db_column="pet_id", related_name="agendamentos"
    )
    data_consulta = models.DateField()
    horario = models.CharField(max_length=5)
    tipo_atendimento = models.CharField(max_length=80)
    observacoes = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="Agendada")

    class Meta:
        db_table = "agendamentos"
        ordering = ["data_consulta", "horario"]

    def __str__(self) -> str:
        return f"{self.data_consulta} {self.horario} - {self.pet.nome}"


class Atividade(models.Model):
    usuario_nome = models.CharField(max_length=120)
    acao = models.CharField(max_length=80)
    entidade = models.CharField(max_length=60)
    detalhe = models.TextField()
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "atividades"
        ordering = ["-id"]
