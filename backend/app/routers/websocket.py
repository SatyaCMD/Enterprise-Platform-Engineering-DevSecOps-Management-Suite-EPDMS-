from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from typing import Optional
from backend.app.websocket.manager import ws_manager

router = APIRouter(tags=["WebSocket Real-Time Broadcast Service"])

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: Optional[str] = Query(None)):
    """Exposes real-time notification stream for clients to subscribe and keep alive."""
    # Register connection and validate token
    connected = await ws_manager.connect(websocket, token=token)
    if not connected:
        return
        
    try:
        # Keep client connection open, handle heartbeats
        while True:
            data = await websocket.receive_text()
            if data == "ping" or data == '{"type":"ping"}':
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        ws_manager.disconnect(websocket)
