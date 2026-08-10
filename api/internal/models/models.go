package models

type User struct {
	ID           int64  `json:"id"`
	Username     string `json:"username"`
	PasswordHash string `json:"-"`
	DisplayName  string `json:"display_name"`
	IsAdmin      bool   `json:"is_admin"`
	CreatedAt    string `json:"created_at"`
}

type WorkoutSession struct {
	ID          int64  `json:"id"`
	UserID      int64  `json:"user_id"`
	PerformedAt string `json:"performed_at"`
	Notes       string `json:"notes"`
	CreatedAt   string `json:"created_at"`
}

type SessionExercise struct {
	ID           int64  `json:"id"`
	SessionID    int64  `json:"session_id"`
	ExerciseID   *int64 `json:"exercise_id"`
	Name         string `json:"name"`
	Position     int    `json:"position"`
	VideoURL     string `json:"video_url"`
	ExerciseType string `json:"exercise_type"`
}

type Exercise struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	VideoURL     string `json:"video_url"`
	ExerciseType string `json:"exercise_type"`
	CreatedAt    string `json:"created_at"`
}

type SleepEntry struct {
	ID          int64   `json:"id"`
	UserID      int64   `json:"user_id"`
	PerformedAt string  `json:"performed_at"`
	Hours       float64 `json:"hours"`
	Quality     int     `json:"quality"`
	Note        string  `json:"note"`
	CreatedAt   string  `json:"created_at"`
}

type PainEntry struct {
	ID          int64  `json:"id"`
	UserID      int64  `json:"user_id"`
	PerformedAt string `json:"performed_at"`
	Location    string `json:"location"`
	Severity    int    `json:"severity"`
	Impact      string `json:"impact"`
	Note        string `json:"note"`
	CreatedAt   string `json:"created_at"`
}

type ScheduleEntry struct {
	ID         int64  `json:"id"`
	UserID     int64  `json:"user_id"`
	DayOfWeek  int    `json:"day_of_week"`
	ExerciseID int64  `json:"exercise_id"`
	Position   int    `json:"position"`
	CreatedAt  string `json:"created_at"`
}

type Set struct {
	ID                int64   `json:"id"`
	SessionExerciseID int64   `json:"session_exercise_id"`
	SetNumber         int     `json:"set_number"`
	Reps              int     `json:"reps"`
	Weight            float64 `json:"weight"`
	DurationSeconds   int     `json:"duration_seconds"`
	Distance          float64 `json:"distance"`
	AvgHeartRate      int     `json:"avg_heart_rate"`
	CreatedAt         string  `json:"created_at"`
}

// ProgressEntry summarizes one logged exercise on one day, for charting trends
// over time. ExerciseID is nil if the library exercise was later deleted.
type ProgressEntry struct {
	ExerciseID      *int64  `json:"exercise_id"`
	ExerciseName    string  `json:"exercise_name"`
	ExerciseType    string  `json:"exercise_type"`
	PerformedAt     string  `json:"performed_at"`
	Reps            int     `json:"reps"`
	Weight          float64 `json:"weight"`
	Sets            int     `json:"sets"`
	DurationSeconds int     `json:"duration_seconds"`
	Distance        float64 `json:"distance"`
	AvgHeartRate    float64 `json:"avg_heart_rate"`
}

// ActivitySession describes one user's workout on one day, for the shared
// family activity views. Exercises is empty (never nil) when nothing was
// logged.
type ActivitySession struct {
	UserID      int64    `json:"user_id"`
	Username    string   `json:"username"`
	DisplayName string   `json:"display_name"`
	Logged      bool     `json:"logged"`
	PerformedAt string   `json:"performed_at"`
	Notes       string   `json:"notes"`
	Exercises   []string `json:"exercises"`
}

// ActivityProgressEntry is a ProgressEntry attributed to a user, for the
// cross-user comparison view.
type ActivityProgressEntry struct {
	UserID          int64   `json:"user_id"`
	Username        string  `json:"username"`
	DisplayName     string  `json:"display_name"`
	ExerciseID      *int64  `json:"exercise_id"`
	ExerciseName    string  `json:"exercise_name"`
	ExerciseType    string  `json:"exercise_type"`
	PerformedAt     string  `json:"performed_at"`
	Reps            int     `json:"reps"`
	Weight          float64 `json:"weight"`
	Sets            int     `json:"sets"`
	DurationSeconds int     `json:"duration_seconds"`
	Distance        float64 `json:"distance"`
	AvgHeartRate    float64 `json:"avg_heart_rate"`
}
