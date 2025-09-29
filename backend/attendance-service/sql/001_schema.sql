CREATE TABLE
    IF NOT EXISTS employees (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        nip VARCHAR(32) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        role ENUM ('EMP', 'HR') NOT NULL DEFAULT 'EMP',
        status ENUM ('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE = InnoDB;

CREATE TABLE
    IF NOT EXISTS users (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        employee_id BIGINT NOT NULL,
        username VARCHAR(80) NOT NULL UNIQUE,
        password_hash VARCHAR(200) NOT NULL,
        last_login DATETIME NULL,
        CONSTRAINT fk_users_employee FOREIGN KEY (employee_id) REFERENCES employees (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

CREATE TABLE
    IF NOT EXISTS attendances (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        employee_id BIGINT NOT NULL,
        type ENUM ('IN', 'OUT') NOT NULL,
        ts_datetime TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        photo_url VARCHAR(255),
        notes VARCHAR(255),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_att_emp FOREIGN KEY (employee_id) REFERENCES employees (id) ON DELETE CASCADE,
        INDEX ix_att_emp_ts (employee_id, ts_datetime),
        INDEX ix_att_type_ts (type, ts_datetime)
    ) ENGINE = InnoDB;