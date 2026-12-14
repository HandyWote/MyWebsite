package routes

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/handywote/website/database"
	"github.com/handywote/website/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ensureUsersTableOnce sync.Once

func ensureUsersTable(t *testing.T) {
	t.Helper()
	ensureUsersTableOnce.Do(func() {
		if err := database.DB.AutoMigrate(&models.User{}); err != nil {
			t.Fatalf("AutoMigrate User 失败: %v", err)
		}
	})
}

func seedFriend(t *testing.T, user models.User) {
	t.Helper()
	if err := database.GetDB().Create(&user).Error; err != nil {
		t.Fatalf("插入测试用户失败: %v", err)
	}
}

func requestFriends(t *testing.T) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/friends", nil)
	GetFriends(c)
	return w
}

func friendsResponse(t *testing.T, w *httptest.ResponseRecorder) []map[string]interface{} {
	t.Helper()
	require.Equal(t, http.StatusOK, w.Code)
	var payload struct {
		Data []map[string]interface{} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &payload))
	return payload.Data
}

func TestGetFriendsOrdersByLastLoginAndPrefersBlogLink(t *testing.T) {
	ensureUsersTable(t)
	database.GetDB().Where("1 = 1").Delete(&models.User{})

	now := time.Now()
	seedFriend(t, models.User{
		Provider:    "github",
		ProviderID:  "1",
		Username:    "older",
		DisplayName: "Older Friend",
		AvatarURL:   "https://avatars.example.com/older.png",
		HTMLURL:     "https://github.com/older",
		Blog:        "https://older.example.com",
		Email:       "older@example.com",
		LastLoginAt: now.Add(-2 * time.Hour),
	})
	seedFriend(t, models.User{
		Provider:    "github",
		ProviderID:  "2",
		Username:    "newer",
		DisplayName: "Newer Friend",
		AvatarURL:   "https://avatars.example.com/newer.png",
		HTMLURL:     "https://github.com/newer",
		Email:       "newer@example.com",
		LastLoginAt: now.Add(-1 * time.Hour),
	})

	friends := friendsResponse(t, requestFriends(t))
	require.Len(t, friends, 2)

	assert.Equal(t, "Newer Friend", friends[0]["display_name"])
	assert.Equal(t, "https://github.com/newer", friends[0]["link"])

	assert.Equal(t, "Older Friend", friends[1]["display_name"])
	assert.Equal(t, "https://older.example.com", friends[1]["link"])
	assert.Equal(t, "https://avatars.example.com/older.png", friends[1]["avatar_url"])
}

func TestGetFriendsFallsBackToUsernameAndSkipsPrivateFields(t *testing.T) {
	ensureUsersTable(t)
	database.GetDB().Where("1 = 1").Delete(&models.User{})

	seedFriend(t, models.User{
		Provider:    "github",
		ProviderID:  "42",
		Username:    "octocat",
		AvatarURL:   "https://avatars.example.com/octocat.png",
		HTMLURL:     "https://github.com/octocat",
		Email:       "octocat@example.com",
		LastLoginAt: time.Now(),
	})

	friends := friendsResponse(t, requestFriends(t))
	require.Len(t, friends, 1)

	require.Equal(t, "octocat", friends[0]["display_name"])
	require.Equal(t, "https://github.com/octocat", friends[0]["link"])
	require.NotContains(t, friends[0], "email")
	require.NotContains(t, friends[0], "username")
	require.NotContains(t, friends[0], "provider_id")
	require.NotContains(t, friends[0], "id")
}

func TestGetFriendsReturnsEmptyListWhenNobodyLoggedIn(t *testing.T) {
	ensureUsersTable(t)
	database.GetDB().Where("1 = 1").Delete(&models.User{})

	body := requestFriends(t).Body.String()
	require.JSONEq(t, `{"code":0,"data":[]}`, body)
}
