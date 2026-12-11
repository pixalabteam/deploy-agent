package agent

import (
	"crypto/subtle"
	"embed"
	"io/fs"
	"net/http"
	"strings"
)

//go:embed adminui/dist
var adminUIFiles embed.FS

func (s *Server) adminUIHandler() http.Handler {
	dist, err := fs.Sub(adminUIFiles, "adminui/dist")
	if err != nil {
		panic(err)
	}
	return http.FileServerFS(dist)
}

func (s *Server) handleAdmin(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/admin/" {
		r.URL.Path = "/"
	} else {
		r.URL.Path = strings.TrimPrefix(r.URL.Path, "/admin")
	}
	w.Header().Set("Cache-Control", "no-cache")
	s.adminUIHandler().ServeHTTP(w, r)
}

// withBasicAuth protects the dashboard with its own HTTP Basic Auth credentials
// (ADMIN_USERNAME/ADMIN_PASSWORD), separate from DEPLOY_WEBHOOK_SECRET, which is a
// machine-to-machine HMAC secret and unsuitable as a password typed in a browser.
// If these two variables are not set the routes return 404, exposing no extra
// surface when the dashboard is not needed.
func (s *Server) withBasicAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.cfg.AdminUsername == "" || s.cfg.AdminPassword == "" {
			http.NotFound(w, r)
			return
		}
		user, pass, ok := r.BasicAuth()
		userOK := subtle.ConstantTimeCompare([]byte(user), []byte(s.cfg.AdminUsername)) == 1
		passOK := subtle.ConstantTimeCompare([]byte(pass), []byte(s.cfg.AdminPassword)) == 1
		if !ok || !userOK || !passOK {
			w.Header().Set("WWW-Authenticate", `Basic realm="deploy-agent"`)
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next(w, r)
	}
}
