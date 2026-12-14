package routes

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/handywote/website/config"
	"github.com/handywote/website/middleware"
	"github.com/handywote/website/models"
	"github.com/handywote/website/utils"
)

// GetComments 获取文章评论
func GetComments(c *gin.Context) {
	id, valid := ParseUintParam(c, "id")
	if !valid {
		return
	}

	comments, err := commentService.ListByArticle(id)
	if err != nil {
		utils.ErrorInternal(c, "Failed to fetch comments")
		return
	}

	items := make([]map[string]interface{}, 0, len(comments))
	for _, comment := range comments {
		items = append(items, buildPublicComment(comment))
	}

	utils.Success(c, gin.H{
		"comments": items,
		"total":    len(items),
	})
}

func buildPublicComment(comment models.Comment) map[string]interface{} {
	return map[string]interface{}{
		"id":         comment.ID,
		"author":     comment.Author,
		"avatar_url": comment.AvatarURL,
		"content":    comment.Content,
		"created_at": comment.CreatedAt,
	}
}

func commentSessionUser(c *gin.Context) *models.User {
	authHeader := c.GetHeader("Authorization")
	tokenString := strings.TrimPrefix(authHeader, "Bearer ")
	if tokenString == authHeader || tokenString == "" {
		return nil
	}

	cfg := config.LoadConfig()
	claims := &middleware.Claims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		return []byte(cfg.JWTSecretKey), nil
	})
	if err != nil || !token.Valid {
		return nil
	}

	user, lookupErr := meUserLookup(c.Request.Context(), "github", claims.Username)
	if lookupErr != nil {
		return nil
	}
	if user == nil {
		return &models.User{Provider: "github", Username: claims.Username}
	}
	return user
}

// CreateComment 创建评论（需登录：GitHub 用户或管理员，见 commentSessionUser）
func CreateComment(c *gin.Context) {
	id, valid := ParseUintParam(c, "id")
	if !valid {
		return
	}

	identity := commentSessionUser(c)
	if identity == nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录后再评论"})
		return
	}

	var input struct {
		Content string `json:"content" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		utils.ErrorBadRequest(c, "Invalid request body")
		return
	}

	cfg := config.LoadConfig()
	identityIP := strings.TrimSpace(c.ClientIP())

	if cfg.CommentLimitEnabled {
		hoursAgo := time.Now().Add(-time.Duration(cfg.CommentLimitTimeWindow) * time.Hour)
		var count int64
		var err error
		if identity.ID > 0 {
			count, err = commentService.CountRecentByUserID(identity.ID, hoursAgo)
		} else if identityIP != "" {
			count, err = commentService.CountRecentBy("ip_address", identityIP, hoursAgo)
		}
		if err == nil && count >= int64(cfg.CommentLimitMaxCount) {
			c.JSON(http.StatusTooManyRequests, utils.Response{
				Code:    http.StatusTooManyRequests,
				Message: "评论次数已达上限，请稍后再试",
			})
			return
		}
	}

	comment := models.Comment{
		ArticleID: id,
		UserID:    identity.ID,
		Author:    identity.DisplayName,
		Email:     strings.TrimSpace(identity.Email),
		Content:   input.Content,
		IPAddress: identityIP,
		UserAgent: c.GetHeader("User-Agent"),
		Status:    "normal",
	}
	if comment.Author == "" {
		comment.Author = identity.Username
	}
	comment.AvatarURL = identity.AvatarURL

	if err := commentService.Create(&comment); err != nil {
		utils.ErrorInternal(c, "Failed to create comment")
		return
	}

	utils.Success(c, comment)
}
