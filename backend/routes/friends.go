package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/handywote/website/utils"
)

func GetFriends(c *gin.Context) {
	friends, err := friendService.Public(c.Request.Context())
	if err != nil {
		utils.ErrorInternal(c, "Failed to fetch friends")
		return
	}
	utils.Success(c, friends)
}
