//go:build !js

// Package wsopt makes WebSocket dial options on every platform.
package wsopt

import (
	"net/http"

	"github.com/coder/websocket"
)

func New(c *http.Client, h http.Header, protocols ...string) *websocket.DialOptions {
	return &websocket.DialOptions{HTTPClient: c, HTTPHeader: h, Subprotocols: protocols}
}
