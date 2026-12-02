# Chipz Inn

The site uses a Node.js API and MySQL for its menu and customer orders.

## Requirements

- Node.js 18 or newer
- MySQL 8 or compatible MySQL server

## Set up the database

1. Run `schema.sql` using a MySQL administrator account. From the MySQL prompt, run `SOURCE` with the full path to the file. For example:

   ```sql
   SOURCE C:/path/to/Jemini/schema.sql;
   ```

   If your project is somewhere else, replace the path with the actual location of `schema.sql`. If the prompt shows `->`, enter `\c` to cancel the unfinished input, then run the `SOURCE` command. The script creates the database and tables and seeds the current menu.
2. Create a dedicated app user and grant only the permissions the site needs. Replace the example password with a strong, unique password:

   ```sql
   CREATE USER 'chipz_app'@'localhost' IDENTIFIED BY 'use-a-strong-unique-password';
   GRANT SELECT ON chipz_inn.menu_items TO 'chipz_app'@'localhost';
   GRANT SELECT, INSERT ON chipz_inn.customer_orders TO 'chipz_app'@'localhost';
   GRANT INSERT ON chipz_inn.order_items TO 'chipz_app'@'localhost';
   ```

3. Copy `.env.example` to `.env` and set your MySQL host, username and password. Keep `.env` private; it is excluded from Git. Public-key retrieval is enabled only for loopback hosts (`localhost`, `127.0.0.1` and `::1`); configure TLS or a trusted server key for remote MySQL hosts.
4. Install dependencies and start the app:

   ```sh
   npm install
   npm start
   ```

5. Open `http://localhost:3000`.

The menu is loaded from MySQL. Submitting checkout stores an order and its line items in MySQL; the API uses the database prices rather than trusting prices sent by the browser. Payment processing is not included.
