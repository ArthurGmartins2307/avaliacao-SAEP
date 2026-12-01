from django.test import TestCase
from rest_framework.test import APIClient

from clinica.crypto import decrypt_cpf, encrypt_cpf, validate_cpf
from clinica.models import Tutor


class ClinicaSecurityAndRulesTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_cpf_aes_gcm_roundtrip_and_validation(self):
        self.assertTrue(validate_cpf("52998224725"))
        self.assertFalse(validate_cpf("11111111111"))
        cipher = encrypt_cpf("52998224725")
        self.assertTrue(cipher.startswith("v1:"))
        self.assertEqual(decrypt_cpf(cipher), "52998224725")

    def test_protected_routes_require_auth(self):
        res = self.client.get("/api/tutores")
        self.assertEqual(res.status_code, 401)
