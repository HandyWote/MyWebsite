package routes

import (
	"context"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/handywote/website/config"
	"github.com/handywote/website/middleware"
	"github.com/handywote/website/models"
	"github.com/handywote/website/repositories"
	"github.com/handywote/website/utils"
)

// Logout 登出（JWT 状态下客户端删除 token 即可）
func Logout(c *gin.Context) {
	utils.Success(c, gin.H{"message": "Logout successful"})
}

var meUserLookup = func(ctx context.Context, provider, username string) (*models.User, error) {
	return repositories.NewUserRepository().FindByUsername(ctx, provider, username)
}

func Me(c *gin.Context) {
	authHeader := c.GetHeader("Authorization")
	tokenString := strings.TrimPrefix(authHeader, "Bearer ")
	if tokenString == authHeader || tokenString == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "not authenticated"})
		return
	}

	cfg := config.LoadConfig()
	claims := &middleware.Claims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		return []byte(cfg.JWTSecretKey), nil
	})
	if err != nil || !token.Valid {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "not authenticated"})
		return
	}

	role := claims.Role
	if role == "" {
		role = middleware.RoleMember
	}

	data := gin.H{
		"username": claims.Username,
		"provider": "github",
		"role":     role,
	}
	if user, lookupErr := meUserLookup(c.Request.Context(), "github", claims.Username); lookupErr == nil && user != nil {
		if user.DisplayName != "" {
			data["display_name"] = user.DisplayName
		}
		if user.AvatarURL != "" {
			data["avatar_url"] = user.AvatarURL
		}
	}

	utils.Success(c, data)
}

// GetCurrentUser 获取当前登录用户信息
func GetCurrentUser(c *gin.Context) {
	// 从 JWT claims 获取用户名
	username, exists := c.Get("username")
	if !exists {
		utils.ErrorUnauthorized(c, "Not authenticated")
		return
	}

	utils.Success(c, gin.H{
		"username": username,
	})
}
