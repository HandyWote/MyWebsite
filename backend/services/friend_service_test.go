package services

import (
	"testing"

	"github.com/handywote/website/models"
	"github.com/stretchr/testify/assert"
)

func TestFriendPayloadFromUser_Link(t *testing.T) {
	tests := []struct {
		name     string
		blog     string
		htmlURL  string
		expected string
	}{
		{name: "bare domain gets https", blog: "meowj.top", expected: "https://meowj.top"},
		{name: "https kept as is", blog: "https://x.dev", expected: "https://x.dev"},
		{name: "http kept as is", blog: "http://x.dev", expected: "http://x.dev"},
		{name: "uppercase scheme kept", blog: "HTTPS://x.dev", expected: "HTTPS://x.dev"},
		{name: "empty stays empty", blog: "", expected: ""},
		{name: "whitespace trimmed", blog: "  meowj.top  ", expected: "https://meowj.top"},
		{name: "falls back to html url", blog: "", htmlURL: "https://github.com/meow", expected: "https://github.com/meow"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			payload := FriendPayloadFromUser(models.User{
				Username: "meow",
				Blog:     tt.blog,
				HTMLURL:  tt.htmlURL,
			})
			assert.Equal(t, tt.expected, payload.Link)
		})
	}
}
