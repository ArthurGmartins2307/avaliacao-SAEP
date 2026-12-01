from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .crypto import hash_session_token
from .models import Sessao


class ExpiringBearerTokenAuthentication(BaseAuthentication):
    keyword = "Bearer"

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header or not auth_header.startswith("Bearer "):
            return None

        token = auth_header[7:].strip()
        if not token:
            raise AuthenticationFailed(
                {"error": "Token de sessão ausente.", "code": "TOKEN_MISSING"}
            )

        token_hash = hash_session_token(token)
        sessao = (
            Sessao.objects.select_related("usuario")
            .filter(token_hash=token_hash)
            .first()
        )
        if not sessao:
            raise AuthenticationFailed(
                {
                    "error": "Sessão inválida ou encerrada. Faça login novamente.",
                    "code": "SESSION_INVALID",
                }
            )

        if sessao.expira_em <= timezone.now():
            sessao.delete()
            raise AuthenticationFailed(
                {
                    "error": "Sua sessão expirou por segurança. Faça login novamente para continuar.",
                    "code": "SESSION_EXPIRED",
                }
            )

        return (sessao.usuario, sessao)

    def authenticate_header(self, request):
        return self.keyword
