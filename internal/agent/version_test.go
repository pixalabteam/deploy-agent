package agent

import (
	"runtime"
	"strings"
	"testing"
)

func TestVersionInfoNamesVersionAndPlatform(t *testing.T) {
	previous := Version
	t.Cleanup(func() { Version = previous })
	Version = "v1.2.3"
	got := VersionInfo()
	if !strings.HasPrefix(got, "v1.2.3") || !strings.HasSuffix(got, runtime.GOOS+"/"+runtime.GOARCH) {
		t.Errorf("unexpected version info %q", got)
	}
}
