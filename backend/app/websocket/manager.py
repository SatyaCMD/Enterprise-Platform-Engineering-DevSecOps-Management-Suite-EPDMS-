import json
from fastapi import WebSocket, status
from typing import List, Dict, Any
from backend.app.core.security import decode_token

class ConnectionManager:
    def __init__(self):
        # Store active websocket connections
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket, token: str = None):
        """Accept connection and optionally authenticate using query token."""
        await websocket.accept()
        
        # Verify JWT Token if provided
        if token:
            try:
                decode_token(token)
            except Exception:
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Invalid authentication token")
                return False
                
        self.active_connections.append(websocket)
        return True

    def disconnect(self, websocket: WebSocket):
        """Remove active socket connection from routing registry."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_personal_message(self, message: str, websocket: WebSocket):
        """Send message directly to a single socket client."""
        await websocket.send_text(message)

    async def broadcast(self, event_type: str, data: Any):
        """Broadcast JSON message payload to all connected clients in real time."""
        payload = {
            "event": event_type,
            "data": data
        }
        message_str = json.dumps(payload, default=str)
        
        # Avoid issues by copying list for iteration
        disconnected = []
        for connection in list(self.active_connections):
            try:
                await connection.send_text(message_str)
            except Exception:
                disconnected.append(connection)
                
        for conn in disconnected:
            self.disconnect(conn)

    def broadcast_sync(self, event_type: str, data: Any):
        """Synchronous wrapper to broadcast messages from background threads safely."""
        import asyncio
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.run_coroutine_threadsafe(self.broadcast(event_type, data), loop)
            else:
                loop.run_until_complete(self.broadcast(event_type, data))
        except RuntimeError:
            new_loop = asyncio.new_event_loop()
            asyncio.set_event_loop(new_loop)
            new_loop.run_until_complete(self.broadcast(event_type, data))
            new_loop.close()
        except Exception as e:
            print(f"Error broadcasting sync event: {e}")

# Singleton Instance
ws_manager = ConnectionManager()
