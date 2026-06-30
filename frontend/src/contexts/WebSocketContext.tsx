import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { getAuthToken } from "../api";

interface WebSocketContextType {
  isConnected: boolean;
  subscribe: (event: string, callback: (data: any) => void) => () => void;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error("useWebSocket must be used within a WebSocketProvider");
  }
  return context;
};

export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const reconnectAttemptsRef = useRef(0);
  const listenersRef = useRef<{ [event: string]: ((data: any) => void)[] }>({});

  const connect = () => {
    // Prevent duplicate connections
    if (socketRef.current && (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const token = getAuthToken();
    const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
    let url = "";

    if (import.meta.env.VITE_WS_URL) {
      // Ensure we append the token if defined
      const separator = import.meta.env.VITE_WS_URL.includes("?") ? "&" : "?";
      url = `${import.meta.env.VITE_WS_URL}${token ? `${separator}token=${encodeURIComponent(token)}` : ""}`;
    } else {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "localhost:8000"
        : window.location.host;
      url = `${protocol}//${host}/api/v1/ws${tokenQuery}`;
    }
    
    console.log("WebSocket: Connecting to", url);
    const ws = new WebSocket(url);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket: Connection established");
      setIsConnected(true);
      reconnectAttemptsRef.current = 0;
      
      // Start Heartbeat interval
      const pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send("ping");
        } else {
          clearInterval(pingInterval);
        }
      }, 25000);
    };

    ws.onmessage = (event) => {
      if (event.data === "pong") return;
      try {
        const payload = JSON.parse(event.data);
        const { event: eventName, data } = payload;
        if (eventName && listenersRef.current[eventName]) {
          listenersRef.current[eventName].forEach((callback) => {
            try {
              callback(data);
            } catch (err) {
              console.error(`WebSocket callback error for event ${eventName}:`, err);
            }
          });
        }
      } catch (err) {
        console.warn("WebSocket: Failed to parse incoming JSON", event.data, err);
      }
    };

    ws.onclose = (event) => {
      console.log(`WebSocket: Connection closed (${event.code}). Attempting reconnect...`);
      setIsConnected(false);
      scheduleReconnect();
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
      ws.close();
    };
  };

  const scheduleReconnect = () => {
    if (reconnectTimeoutRef.current) return;
    
    const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
    reconnectAttemptsRef.current += 1;
    
    console.log(`WebSocket: Retrying connection in ${delay}ms (Attempt ${reconnectAttemptsRef.current})`);
    
    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectTimeoutRef.current = null;
      connect();
    }, delay);
  };

  const subscribe = (event: string, callback: (data: any) => void) => {
    if (!listenersRef.current[event]) {
      listenersRef.current[event] = [];
    }
    listenersRef.current[event].push(callback);
    
    // Return unsubscribe function
    return () => {
      listenersRef.current[event] = listenersRef.current[event].filter((cb) => cb !== callback);
    };
  };

  // Connect on mount, disconnect on unmount
  useEffect(() => {
    connect();
    return () => {
      if (socketRef.current) {
        // Remove close listener to prevent loop on intentional cleanup
        socketRef.current.onclose = null;
        socketRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, []);

  return (
    <WebSocketContext.Provider value={{ isConnected, subscribe }}>
      {children}
    </WebSocketContext.Provider>
  );
};
