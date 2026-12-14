package middleware

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/stretchr/testify/assert"
)

func TestJWTAuth(t *testing.T) {
	gin.SetMode(gin.TestMode)

	claims := jwt.MapClaims{
		"username": "admin",
		"exp":      time.Now().Add(time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, _ := token.SignedString([]byte("test-secret"))

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest("GET", "/", nil)
	c.Request.Header.Set("Authorization", "Bearer "+tokenString)

	JWTAuth("test-secret")(c)

	username, exists := c.Get("username")
	assert.True(t, exists)
	assert.Equal(t, "admin", username)

	role, exists := c.Get("role")
	assert.True(t, exists)
	assert.Equal(t, RoleMember, role)

	w2 := httptest.NewRecorder()
	c2, _ := gin.CreateTestContext(w2)
	c2.Request = httptest.NewRequest("GET", "/", nil)
	c2.Request.Header.Set("Authorization", "Bearer invalid-token")

	JWTAuth("test-secret")(c2)

	assert.True(t, c2.IsAborted())
	assert.Equal(t, 401, w2.Code)
}

func TestJWTAuthSetsAdminRoleFromClaims(t *testing.T) {
	gin.SetMode(gin.TestMode)

	token, err := GenerateToken("admin", RoleAdmin, "github", "test-secret", 3600)
	assert.NoError(t, err)

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest("GET", "/", nil)
	c.Request.Header.Set("Authorization", "Bearer "+token)

	JWTAuth("test-secret")(c)

	role, exists := c.Get("role")
	assert.True(t, exists)
	assert.Equal(t, RoleAdmin, role)
}

func TestJWTAuthNoToken(t *testing.T) {
	gin.SetMode(gin.TestMode)

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest("GET", "/", nil)

	JWTAuth("test-secret")(c)

	assert.True(t, c.IsAborted())
	assert.Equal(t, 401, w.Code)
}

func TestGenerateToken(t *testing.T) {
	token, err := GenerateToken("admin", RoleAdmin, "github", "secret", 3600)
	assert.NoError(t, err)
	assert.NotEmpty(t, token)

	parsed, err := jwt.ParseWithClaims(token, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		return []byte("secret"), nil
	})
	assert.NoError(t, err)
	assert.True(t, parsed.Valid)

	claims := parsed.Claims.(*Claims)
	assert.Equal(t, "admin", claims.Username)
	assert.Equal(t, RoleAdmin, claims.Role)
	assert.Equal(t, "github", claims.Provider)
}

func TestRequireAdmin(t *testing.T) {
	gin.SetMode(gin.TestMode)

	t.Run("admin role passes", func(t *testing.T) {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest("GET", "/", nil)
		c.Set("role", RoleAdmin)

		RequireAdmin()(c)

		assert.False(t, c.IsAborted())
		assert.Equal(t, 200, w.Code)
	})

	t.Run("member role rejected", func(t *testing.T) {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest("GET", "/", nil)
		c.Set("role", RoleMember)

		RequireAdmin()(c)

		assert.True(t, c.IsAborted())
		assert.Equal(t, 403, w.Code)
		assert.JSONEq(t, `{"error": "admin access required"}`, w.Body.String())
	})

	t.Run("legacy token without role rejected", func(t *testing.T) {
		claims := jwt.MapClaims{
			"username": "admin",
			"exp":      time.Now().Add(time.Hour).Unix(),
		}
		token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
		tokenString, _ := token.SignedString([]byte("test-secret"))

		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest("GET", "/", nil)
		c.Request.Header.Set("Authorization", "Bearer "+tokenString)

		JWTAuth("test-secret")(c)
		RequireAdmin()(c)

		assert.True(t, c.IsAborted())
		assert.Equal(t, 403, w.Code)
	})
}
