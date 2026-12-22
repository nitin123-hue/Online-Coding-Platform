import unittest
from unittest.mock import patch
import httpx
from server import judge, main


class Providers(unittest.TestCase):
    def test_batch(self):
        def handler(request):
            if request.method == "POST":
                return httpx.Response(201, json=[{"token": "a"}, {"token": "b"}])
            return httpx.Response(
                200,
                json=dict(
                    submissions=[
                        dict(
                            token="b",
                            status=dict(id=6, description="Compilation error"),
                            compile_output=judge.encode("Missing bracket"),
                        ),
                        dict(token="a", status=dict(id=3), stdout=judge.encode("42")),
                    ]
                ),
            )

        client = httpx.Client(transport=httpx.MockTransport(handler))
        with patch.object(judge, "url", "https://example.invalid"), patch.object(
            judge.httpx, "Client", return_value=client
        ):
            self.assertEqual(
                judge.remote("python", "print(42)", ["a", "b"]),
                [{"output": "42"}, {"error": "Missing bracket"}],
            )

    def test_notes(self):
        response = httpx.Response(
            200,
            request=httpx.Request("POST", "https://example.invalid"),
            json=dict(choices=[dict(message=dict(content="Use a map."))]),
        )
        with patch.object(main, "llm", "test"), patch.object(
            main, "identity", return_value={"id": "test"}
        ), patch.object(main.httpx, "post", return_value=response) as call, patch.dict(
            main.os.environ, LLM_URL="https://example.invalid"
        ):
            self.assertEqual(
                main.guide("1", main.Question(question="map"), None)["answer"],
                "Use a map.",
            )
            self.assertIn(
                "map", call.call_args.kwargs["json"]["messages"][0]["content"]
            )
