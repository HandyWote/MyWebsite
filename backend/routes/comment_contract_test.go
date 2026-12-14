package routes

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"sync"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/handywote/website/database"
	"github.com/handywote/website/middleware"
	"github.com/handywote/website/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// commentTestRouter 只挂评论路由，不依赖 SetupRoutes。
// 共享内存库只迁移了文章/outbox（见 TestMain），评论表在首次测试时补迁。
var ensureCommentTableOnce sync.Once

func ensureCommentTable(t *testing.T) {
	t.Helper()
	ensureCommentTableOnce.Do(func() {
		if err := database.DB.AutoMigrate(&models.Comment{}); err != nil {
			t.Fatalf("AutoMigrate Comment 失败: %v", err)
		}
	})
}

func commentTestRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/api/articles/:id/comments", GetComments)
	r.POST("/api/articles/:id/comments", CreateComment)
	return r
}

func postComment(t *testing.T, router http.Handler, body, token string) *httptest.ResponseRecorder {
	t.Helper()
	return postCommentFrom(t, router, body, token, "192.0.2.1:1234")
}

func postCommentFrom(t *testing.T, router http.Handler, body, token, remoteAddr string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/articles/7/comments", strings.NewReader(body))
	req.RemoteAddr = remoteAddr
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func stubGithubUser(t *testing.T, user *models.User) {
	t.Helper()
	oldLookup := meUserLookup
	meUserLookup = func(_ context.Context, provider, username string) (*models.User, error) {
		return user, nil
	}
	t.Cleanup(func() { meUserLookup = oldLookup })
}

func githubToken(t *testing.T, username string) string {
	t.Helper()
	token, err := middleware.GenerateToken(username, middleware.RoleMember, "github", "test-jwt-secret", 3600)
	require.NoError(t, err)
	return token
}

func TestGetCommentsPublicPayloadWhitelist(t *testing.T) {
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")
	ensureCommentTable(t)

	const articleID = 42
	require.NoError(t, database.DB.Where("article_id = ?", articleID).Delete(&models.Comment{}).Error)
	require.NoError(t, commentService.Create(&models.Comment{
		ArticleID: articleID,
		UserID:    601,
		Author:    "Octo Cat",
		Email:     "secret@example.com",
		AvatarURL: "https://avatars.example.com/octocat.png",
		Content:   "public text",
		IPAddress: "203.0.113.5",
		UserAgent: "secret-agent/1.0",
		Status:    "normal",
	}))

	router := commentTestRouter()
	req := httptest.NewRequest(http.MethodGet, "/api/articles/42/comments", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	require.Equal(t, http.StatusOK, w.Code)

	body := w.Body.String()
	for _, leaked := range []string{"email", "ip_address", "user_agent", "status", "article_id", "user_id", "secret@example.com", "203.0.113.5", "secret-agent"} {
		assert.NotContains(t, body, leaked)
	}

	var resp struct {
		Data struct {
			Comments []map[string]interface{} `json:"comments"`
			Total    int                      `json:"total"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &resp))
	require.Len(t, resp.Data.Comments, 1)
	assert.Equal(t, 1, resp.Data.Total)

	comment := resp.Data.Comments[0]
	assert.Equal(t, []string{"author", "avatar_url", "content", "created_at", "id"}, sortedKeys(comment))
	assert.Equal(t, "Octo Cat", comment["author"])
	assert.Equal(t, "public text", comment["content"])
}

func sortedKeys(m map[string]interface{}) []string {
	keys := make([]string, 0, len(m))
	for key := range m {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	return keys
}

func TestCreateCommentRateLimitByUserID(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "true")
	t.Setenv("COMMENT_LIMIT_MAX_COUNT", "1")
	ensureCommentTable(t)

	const userID = 701
	require.NoError(t, database.DB.Where("user_id = ?", userID).Delete(&models.Comment{}).Error)
	require.NoError(t, commentService.Create(&models.Comment{
		ArticleID: 7,
		UserID:    userID,
		Author:    "Octo Cat",
		Content:   "first",
		IPAddress: "198.51.100.1",
		Status:    "normal",
	}))

	stubGithubUser(t, &models.User{ID: userID, Provider: "github", Username: "octocat", DisplayName: "Octo Cat", Email: "real@users.example.com"})
	token := githubToken(t, "octocat")

	w := postCommentFrom(t, commentTestRouter(), `{"email":"other@example.com","content":"second"}`, token, "198.51.100.2:1234")
	require.Equal(t, http.StatusTooManyRequests, w.Code)
}

func TestCreateCommentRateLimitPrefersUserIDOverIP(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "true")
	t.Setenv("COMMENT_LIMIT_MAX_COUNT", "1")
	ensureCommentTable(t)

	const userID = 702
	const clientAddr = "198.51.100.7:1234"
	require.NoError(t, database.DB.Where("user_id = ?", userID).Delete(&models.Comment{}).Error)
	require.NoError(t, database.DB.Where("ip_address = ?", "198.51.100.7").Delete(&models.Comment{}).Error)
	require.NoError(t, commentService.Create(&models.Comment{
		ArticleID: 7,
		Author:    "legacy",
		Content:   "same ip",
		IPAddress: "198.51.100.7",
		Status:    "normal",
	}))

	stubGithubUser(t, &models.User{ID: userID, Provider: "github", Username: "octocat", DisplayName: "Octo Cat"})

	w := postCommentFrom(t, commentTestRouter(), `{"content":"hi"}`, githubToken(t, "octocat"), clientAddr)
	require.Equal(t, http.StatusOK, w.Code)
}

func TestCreateCommentRateLimitFallsBackToIP(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "true")
	t.Setenv("COMMENT_LIMIT_MAX_COUNT", "1")
	ensureCommentTable(t)

	const clientAddr = "198.51.100.9:1234"
	require.NoError(t, database.DB.Where("ip_address = ?", "198.51.100.9").Delete(&models.Comment{}).Error)
	require.NoError(t, commentService.Create(&models.Comment{
		ArticleID: 7,
		Author:    "legacy",
		Content:   "same ip",
		IPAddress: "198.51.100.9",
		Status:    "normal",
	}))

	stubGithubUser(t, nil)

	w := postCommentFrom(t, commentTestRouter(), `{"content":"hi"}`, githubToken(t, "octocat"), clientAddr)
	require.Equal(t, http.StatusTooManyRequests, w.Code)
}

func commentResponseData(t *testing.T, w *httptest.ResponseRecorder) models.Comment {
	t.Helper()
	var resp struct {
		Data models.Comment `json:"data"`
	}
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &resp))
	return resp.Data
}

func TestCreateCommentGithubIdentityOverride(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")

	stubGithubUser(t, &models.User{
		ID:          501,
		Provider:    "github",
		Username:    "octocat",
		DisplayName: "Octo Cat",
		AvatarURL:   "https://avatars.example.com/octocat.png",
		Email:       "octocat@users.example.com",
	})

	token := githubToken(t, "octocat")
	ensureCommentTable(t)

	w := postComment(t, commentTestRouter(), `{"author":"fake name","email":"fake@example.com","content":"hello from github"}`, token)
	require.Equal(t, http.StatusOK, w.Code)
	data := commentResponseData(t, w)
	assert.Equal(t, "Octo Cat", data.Author)
	assert.Equal(t, "https://avatars.example.com/octocat.png", data.AvatarURL)
	assert.Equal(t, "octocat@users.example.com", data.Email)
	assert.Equal(t, "normal", data.Status)

	var saved models.Comment
	require.NoError(t, database.DB.First(&saved, data.ID).Error)
	assert.Equal(t, uint(501), saved.UserID)
	assert.Equal(t, "octocat@users.example.com", saved.Email)
}

func TestCreateCommentGithubIdentityFallsBackToUsername(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")

	stubGithubUser(t, &models.User{Provider: "github", Username: "octocat", AvatarURL: ""})

	token := githubToken(t, "octocat")

	ensureCommentTable(t)
	w := postComment(t, commentTestRouter(), `{"content":"hi"}`, token)
	require.Equal(t, http.StatusOK, w.Code)
	data := commentResponseData(t, w)
	assert.Equal(t, "octocat", data.Author)
	assert.Empty(t, data.AvatarURL)
}

func TestCreateCommentRequiresLogin(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")
	ensureCommentTable(t)

	w := postComment(t, commentTestRouter(), `{"content":"hello"}`, "")
	require.Equal(t, http.StatusUnauthorized, w.Code)

	w = postComment(t, commentTestRouter(), `{"content":"hello"}`, "not-a-jwt")
	require.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestCreateCommentGithubIdentityWithoutUserRow(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")

	stubGithubUser(t, nil)

	token := githubToken(t, "octocat")

	ensureCommentTable(t)
	w := postComment(t, commentTestRouter(), `{"content":"hi"}`, token)
	require.Equal(t, http.StatusOK, w.Code)
	data := commentResponseData(t, w)
	assert.Equal(t, "octocat", data.Author)
	assert.Empty(t, data.AvatarURL)
	assert.Empty(t, data.Email)

	var saved models.Comment
	require.NoError(t, database.DB.First(&saved, data.ID).Error)
	assert.Zero(t, saved.UserID)
	assert.Empty(t, saved.Email)
}

func TestCreateCommentIgnoresClientAuthorAndEmail(t *testing.T) {
	t.Setenv("JWT_SECRET_KEY", "test-jwt-secret")
	t.Setenv("COMMENT_LIMIT_ENABLED", "false")

	stubGithubUser(t, &models.User{
		ID:          502,
		Provider:    "github",
		Username:    "octocat",
		DisplayName: "Octo Cat",
		Email:       "real@users.example.com",
	})

	ensureCommentTable(t)
	w := postComment(t, commentTestRouter(), `{"author":"forged","email":"forged@example.com","avatar_url":"https://forged.example.com/a.png","content":"hi"}`, githubToken(t, "octocat"))
	require.Equal(t, http.StatusOK, w.Code)

	data := commentResponseData(t, w)
	var saved models.Comment
	require.NoError(t, database.DB.First(&saved, data.ID).Error)
	assert.Equal(t, "Octo Cat", saved.Author)
	assert.Equal(t, "real@users.example.com", saved.Email)
}
