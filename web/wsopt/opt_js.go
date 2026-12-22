// Package wsopt makes WebSocket dial options on every platform.
package wsopt

import (
	"net/http"

	"github.com/coder/websocket"
)

// New leaves the client and headers out: browsers let pages set neither.
func New(_ *http.Client, _ http.Header, protocols ...string) *websocket.DialOptions {
	return &websocket.DialOptions{Subprotocols: protocols}
}
