import pytest

from mcp_cftv.demo import cameras


@pytest.fixture
def anyio_backend():
    return "asyncio"


class Relogio:
    """O tempo das câmeras de mentira, na mão do teste."""

    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


@pytest.fixture
def relogio():
    return Relogio()


@pytest.fixture
def cams(relogio):
    return cameras(relogio)
