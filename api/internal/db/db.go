package db

import (
	"database/sql"
	_ "embed"
)

//go:embed schema.sql
var schema string

func Open(path string) (*sql.DB, error) {
	conn, err := sql.Open("sqlite", "file:"+path+"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)")
	if err != nil {
		return nil, err
	}
	if err := migrate(conn); err != nil {
		conn.Close()
		return nil, err
	}
	return conn, nil
}

func migrate(conn *sql.DB) error {
	if _, err := conn.Exec(schema); err != nil {
		return err
	}
	if err := addColumnIfMissing(conn, "users", "display_name", "TEXT NOT NULL DEFAULT ''"); err != nil {
		return err
	}
	if err := addColumnIfMissing(conn, "session_exercises", "exercise_id", "INTEGER REFERENCES exercises(id) ON DELETE SET NULL"); err != nil {
		return err
	}
	if err := addColumnIfMissing(conn, "exercises", "exercise_type", "TEXT NOT NULL DEFAULT 'strength'"); err != nil {
		return err
	}
	if err := addColumnIfMissing(conn, "sets", "duration_seconds", "INTEGER NOT NULL DEFAULT 0"); err != nil {
		return err
	}
	if err := addColumnIfMissing(conn, "sets", "distance", "REAL NOT NULL DEFAULT 0"); err != nil {
		return err
	}
	return addColumnIfMissing(conn, "sets", "avg_heart_rate", "INTEGER NOT NULL DEFAULT 0")
}

// addColumnIfMissing adds a column to a table already created by an older
// version of schema.sql. CREATE TABLE IF NOT EXISTS only applies to brand-new
// databases, so schema changes to existing tables need this instead.
func addColumnIfMissing(conn *sql.DB, table, column, definition string) error {
	rows, err := conn.Query(`SELECT name FROM pragma_table_info(?)`, table)
	if err != nil {
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			return err
		}
		if name == column {
			return rows.Err()
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}

	_, err = conn.Exec("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition)
	return err
}

// SeedAdmin creates the initial admin account if no users exist yet.
func SeedAdmin(conn *sql.DB, username, passwordHash string) error {
	var count int
	if err := conn.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	_, err := conn.Exec(`INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)`, username, passwordHash)
	return err
}
