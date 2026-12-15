package services

import (
	"context"
	"strings"

	"github.com/handywote/website/models"
	"github.com/handywote/website/repositories"
)

type FriendPayload struct {
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
	Link        string `json:"link"`
}

type FriendService struct {
	repository *repositories.UserRepository
}

func NewFriendService(repository ...*repositories.UserRepository) *FriendService {
	repo := repositories.NewUserRepository()
	if len(repository) > 0 && repository[0] != nil {
		repo = repository[0]
	}
	return &FriendService{repository: repo}
}

func (s *FriendService) Public(ctx context.Context) ([]FriendPayload, error) {
	users, err := s.repository.ListFriends(ctx)
	if err != nil {
		return nil, err
	}
	friends := make([]FriendPayload, 0, len(users))
	for _, user := range users {
		friends = append(friends, FriendPayloadFromUser(user))
	}
	return friends, nil
}

func FriendPayloadFromUser(user models.User) FriendPayload {
	name := strings.TrimSpace(user.DisplayName)
	if name == "" {
		name = strings.TrimSpace(user.Username)
	}
	link := strings.TrimSpace(user.Blog)
	if link == "" {
		link = strings.TrimSpace(user.HTMLURL)
	}
	if link != "" {
		lower := strings.ToLower(link)
		if !strings.HasPrefix(lower, "http://") && !strings.HasPrefix(lower, "https://") {
			link = "https://" + link
		}
	}
	return FriendPayload{
		DisplayName: name,
		AvatarURL:   strings.TrimSpace(user.AvatarURL),
		Link:        link,
	}
}
