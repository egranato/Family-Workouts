package handlers

import (
	"encoding/json"
	"net/http"

	"workout-api/internal/auth"
)

type createUserInput struct {
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	IsAdmin     bool   `json:"is_admin"`
}

func (h *Handlers) createUser(w http.ResponseWriter, r *http.Request) {
	var in createUserInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.Username == "" {
		writeError(w, http.StatusBadRequest, "username is required")
		return
	}

	password, err := auth.GenerateTempPassword()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate password")
		return
	}

	hash, err := h.auth.HashPassword(password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to hash password")
		return
	}

	adminFlag := 0
	if in.IsAdmin {
		adminFlag = 1
	}

	displayName := in.DisplayName
	if displayName == "" {
		displayName = in.Username
	}

	res, err := h.db.Exec(`INSERT INTO users (username, password_hash, display_name, is_admin) VALUES (?, ?, ?, ?)`, in.Username, hash, displayName, adminFlag)
	if err != nil {
		writeError(w, http.StatusConflict, "username already taken")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]any{
		"id":       id,
		"username": in.Username,
		"password": password,
	})
}

type userSummary struct {
	ID          int64  `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	IsAdmin     bool   `json:"is_admin"`
	CreatedAt   string `json:"created_at"`
}

func (h *Handlers) listUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(`SELECT id, username, display_name, is_admin, created_at FROM users ORDER BY username`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list users")
		return
	}
	defer rows.Close()

	users := []userSummary{}
	for rows.Next() {
		var u userSummary
		if err := rows.Scan(&u.ID, &u.Username, &u.DisplayName, &u.IsAdmin, &u.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to list users")
			return
		}
		users = append(users, u)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list users")
		return
	}

	writeJSON(w, http.StatusOK, users)
}
