"""Servidor MCP para câmeras de segurança: a IA olha, com trava, e nada além disso."""
from .camera import Camera, ErroCamera, pegar
from .servidor import criar
from .trava import Diario

__all__ = ["Camera", "Diario", "ErroCamera", "criar", "pegar"]
