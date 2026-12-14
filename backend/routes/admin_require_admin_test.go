package routes

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/handywote/website/config"
	"github.com/handywote/website/middleware"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupRoutesTestEngine(t *testing.T) *gin.Engine {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	cfg := &config.Config{JWTSecretKey: "test-secret", UploadFolder: "uploads"}
	require.NoError(t, SetupRoutes(r, cfg))
	return r
}

func adminBearerGet(t *testing.T, router http.Handler, path, token string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func TestAdminVerifyAdminRoleTokenAllowed(t *testing.T) {
	router := setupRoutesTestEngine(t)

	token, err := middleware.GenerateToken("admin", middleware.RoleAdmin, "github", "test-secret", 3600)
	require.NoError(t, err)

	w := adminBearerGet(t, router, "/api/admin/verify", token)

	require.Equal(t, http.StatusOK, w.Code)
	var resp struct {
		Code int `json:"code"`
		Data struct {
			Valid    bool   `json:"valid"`
			Username string `json:"username"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &resp))
	assert.True(t, resp.Data.Valid)
	assert.Equal(t, "admin", resp.Data.Username)
}

func TestAdminVerifyMemberTokenForbidden(t *testing.T) {
	router := setupRoutesTestEngine(t)

	token, err := middleware.GenerateToken("octocat", middleware.RoleMember, "github", "test-secret", 3600)
	require.NoError(t, err)

	w := adminBearerGet(t, router, "/api/admin/verify", token)

	require.Equal(t, http.StatusForbidden, w.Code)
	assert.JSONEq(t, `{"error":"admin access required"}`, w.Body.String())
}

func TestAdminVerifyLegacyTokenWithoutRoleForbidden(t *testing.T) {
	router := setupRoutesTestEngine(t)

	legacy := jwt.NewWithClaims(jwt.SigningMethodHS256, middleware.Claims{
		Username: "admin",
		Provider: "password",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	})
	token, err := legacy.SignedString([]byte("test-secret"))
	require.NoError(t, err)

	w := adminBearerGet(t, router, "/api/admin/verify", token)

	require.Equal(t, http.StatusForbidden, w.Code)
	assert.JSONEq(t, `{"error":"admin access required"}`, w.Body.String())
}

func TestAdminAuthMeMemberTokenForbidden(t *testing.T) {
	router := setupRoutesTestEngine(t)

	token, err := middleware.GenerateToken("octocat", middleware.RoleMember, "github", "test-secret", 3600)
	require.NoError(t, err)

	w := adminBearerGet(t, router, "/api/admin/auth/me", token)

	require.Equal(t, http.StatusForbidden, w.Code)
	assert.JSONEq(t, `{"error":"admin access required"}`, w.Body.String())
}

func TestRouteAlignment_GithubOAuthAndMeRoutesRegistered(t *testing.T) {
	router := setupRoutesTestEngine(t)

	cases := []struct {
		name   string
		method string
		path   string
	}{
		{name: "github authorize", method: http.MethodGet, path: "/api/auth/github/authorize"},
		{name: "github callback", method: http.MethodGet, path: "/api/auth/github/callback"},
		{name: "exchange", method: http.MethodPost, path: "/api/auth/exchange"},
		{name: "me", method: http.MethodGet, path: "/api/auth/me"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(tc.method, tc.path, nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.NotEqual(t, http.StatusNotFound, w.Code, "route should exist")
		})
	}
}
