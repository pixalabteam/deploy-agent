package agent

import (
	"fmt"
	"runtime"
	"runtime/debug"
)

// Version is set at release time: -ldflags "-X github.com/pixalabteam/deploy-agent/internal/agent.Version=v0.1.2".
// A build made without it reports "dev", plus the commit when Go recorded one.
var Version = "dev"

// VersionInfo is what the dashboard and `deploy-agent -version` show.
func VersionInfo() string {
	info := Version
	if commit := buildCommit(); commit != "" {
		info += " (" + commit + ")"
	}
	return fmt.Sprintf("%s %s/%s", info, runtime.GOOS, runtime.GOARCH)
}

func buildCommit() string {
	build, ok := debug.ReadBuildInfo()
	if !ok {
		return ""
	}
	var revision, modified string
	for _, setting := range build.Settings {
		switch setting.Key {
		case "vcs.revision":
			revision = setting.Value
		case "vcs.modified":
			modified = setting.Value
		}
	}
	if len(revision) > 7 {
		revision = revision[:7]
	}
	if revision != "" && modified == "true" {
		revision += "-dirty"
	}
	return revision
}
