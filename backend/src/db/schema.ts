import Database from "better-sqlite3";

export function initializeDatabase(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      resource_type TEXT,
      user_name TEXT,
      raw_json TEXT
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY,
      ticket_number TEXT NOT NULL,
      title TEXT,
      status INTEGER NOT NULL,
      assigned_resource_id INTEGER,
      due_date_time TEXT,
      completed_date TEXT,
      create_date TEXT NOT NULL,
      description TEXT,
      resolution TEXT,
      priority INTEGER,
      last_activity_date TEXT,
      queue_id INTEGER,
      company_id INTEGER,
      contact_id INTEGER,
      ticket_type INTEGER,
      ticket_category INTEGER,
      issue_type INTEGER,
      sub_issue_type INTEGER,
      estimated_hours REAL,
      first_response_date_time TEXT,
      resolved_date_time TEXT,
      raw_json TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ticket_notes (
      id INTEGER PRIMARY KEY,
      ticket_id INTEGER NOT NULL,
      title TEXT,
      description TEXT,
      note_type INTEGER,
      publish INTEGER,
      create_date_time TEXT,
      creator_resource_id INTEGER,
      created_by_contact_id INTEGER,
      last_activity_date TEXT,
      raw_json TEXT,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id INTEGER PRIMARY KEY,
      ticket_id INTEGER NOT NULL,
      resource_id INTEGER,
      date_worked TEXT,
      start_date_time TEXT,
      end_date_time TEXT,
      hours_worked REAL,
      hours_to_bill REAL,
      summary_notes TEXT,
      internal_notes TEXT,
      create_date_time TEXT,
      last_modified_date_time TEXT,
      time_entry_type INTEGER,
      raw_json TEXT,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_calls (
      id INTEGER PRIMARY KEY,
      company_id INTEGER,
      description TEXT,
      start_date_time TEXT,
      end_date_time TEXT,
      duration REAL,
      status INTEGER,
      is_complete INTEGER,
      create_date_time TEXT,
      creator_resource_id INTEGER,
      raw_json TEXT
    );

    CREATE TABLE IF NOT EXISTS service_call_tickets (
      id INTEGER PRIMARY KEY,
      service_call_id INTEGER NOT NULL,
      ticket_id INTEGER NOT NULL,
      FOREIGN KEY (service_call_id) REFERENCES service_calls(id) ON DELETE CASCADE,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS health_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      ticket_number TEXT NOT NULL,
      assessed_at TEXT NOT NULL DEFAULT (datetime('now')),
      overall_status TEXT NOT NULL CHECK (overall_status IN ('pass', 'fail')),
      rule_results_json TEXT NOT NULL,
      ai_summary TEXT,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sync_metadata (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_run_at TEXT,
      last_run_status TEXT CHECK (last_run_status IN ('success', 'error', 'running')),
      ticket_count INTEGER,
      error_message TEXT
    );

    INSERT OR IGNORE INTO sync_metadata (id) VALUES (1);

    CREATE INDEX IF NOT EXISTS idx_tickets_assigned ON tickets(assigned_resource_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
    CREATE INDEX IF NOT EXISTS idx_ticket_notes_ticket ON ticket_notes(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_time_entries_ticket ON time_entries(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_service_call_tickets_ticket ON service_call_tickets(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_health_results_ticket ON health_results(ticket_id);
  `);
}
