package auth

import (
	"crypto/rand"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// tempPasswordChars excludes visually ambiguous characters (0/O, 1/I/l) so
// generated passwords are easy to read aloud or retype.
const tempPasswordChars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"

// GenerateTempPassword returns a random password for admin-created accounts.
// It's shown once at creation time, since only its bcrypt hash is stored.
func GenerateTempPassword() (string, error) {
	const length = 12
	b := make([]byte, length)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	for i, v := range b {
		b[i] = tempPasswordChars[int(v)%len(tempPasswordChars)]
	}
	return string(b), nil
}

type Service struct {
	secret []byte
	ttl    time.Duration
}

func New(secret string, ttl time.Duration) *Service {
	return &Service{secret: []byte(secret), ttl: ttl}
}

func (s *Service) HashPassword(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(b), err
}

func (s *Service) CheckPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}

func (s *Service) IssueToken(userID int64, username string, isAdmin bool) (string, error) {
	claims := jwt.MapClaims{
		"sub": userID,
		"usr": username,
		"adm": isAdmin,
		"exp": time.Now().Add(s.ttl).Unix(),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.secret)
}
