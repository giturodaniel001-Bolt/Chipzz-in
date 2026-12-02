require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const path = require("node:path");

const app = express();
const port = Number(process.env.PORT || 3000);
const databasePort = Number(process.env.DB_PORT || 3306);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
}
if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
    throw new Error("DB_PORT must be a valid TCP port.");
}
for (const name of ["DB_HOST", "DB_USER", "DB_NAME"]) {
    if (!process.env[name]) throw new Error(`${name} must be set in the .env file.`);
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: databasePort,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
    // Retrieve the RSA key only for local development connections.
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(process.env.DB_HOST.toLowerCase()),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

app.use(express.json({ limit: "32kb" }));

app.get("/", (_request, response) => {
    response.sendFile(path.join(__dirname, "Homepage.html"));
});

app.get("/Homepage.css", (_request, response) => {
    response.sendFile(path.join(__dirname, "Homepage.css"));
});

app.get("/Homepage.js", (_request, response) => {
    response.sendFile(path.join(__dirname, "Homepage.js"));
});

app.get("/api/menu", async (_request, response) => {
    try {
        const [rows] = await pool.execute(
            `SELECT id, name, category, description, price, image_url AS image
             FROM menu_items
             WHERE is_available = TRUE
             ORDER BY sort_order, name`
        );
        response.json(rows.map((item) => ({ ...item, price: Number(item.price) })));
    } catch (error) {
        console.error("Could not load menu from MySQL:", error);
        response.status(503).json({ error: "The menu is temporarily unavailable. Please try again shortly." });
    }
});

app.post("/api/orders", async (request, response) => {
    const { customerName, phone, fulfilment, address, items } = request.body || {};
    const name = typeof customerName === "string" ? customerName.trim() : "";
    const customerPhone = typeof phone === "string" ? phone.trim() : "";
    const deliveryAddress = typeof address === "string" ? address.trim() : "";

    if (!name || name.length > 100) {
        return response.status(400).json({ error: "Enter your name (up to 100 characters)." });
    }
    if (!customerPhone || customerPhone.length > 30 || !/^[0-9+()\-\s]{7,30}$/.test(customerPhone)) {
        return response.status(400).json({ error: "Enter a valid phone number." });
    }
    if (fulfilment !== "Pickup" && fulfilment !== "Delivery") {
        return response.status(400).json({ error: "Choose pickup or delivery." });
    }
    if (fulfilment === "Delivery" && (!deliveryAddress || deliveryAddress.length > 500)) {
        return response.status(400).json({ error: "Enter a delivery address (up to 500 characters)." });
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
        return response.status(400).json({ error: "Your order must contain between 1 and 20 menu items." });
    }

    const quantities = new Map();
    for (const item of items) {
        if (!item || typeof item.productId !== "string" || item.productId.length > 50
            || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
            return response.status(400).json({ error: "The order contains an invalid menu item or quantity." });
        }
        const quantity = (quantities.get(item.productId) || 0) + item.quantity;
        if (quantity > 20) {
            return response.status(400).json({ error: "A maximum of 20 of each menu item can be ordered." });
        }
        quantities.set(item.productId, quantity);
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const ids = [...quantities.keys()];
        const placeholders = ids.map(() => "?").join(", ");
        const [products] = await connection.execute(
            `SELECT id, name, price
             FROM menu_items
             WHERE is_available = TRUE AND id IN (${placeholders})`,
            ids
        );

        if (products.length !== ids.length) {
            await connection.rollback();
            return response.status(400).json({ error: "One or more selected items are no longer available. Refresh the menu and try again." });
        }

        const productById = new Map(products.map((product) => [product.id, product]));
        const orderLines = ids.map((id) => {
            const product = productById.get(id);
            const quantity = quantities.get(id);
            const unitPrice = Number(product.price);
            return {
                product,
                quantity,
                unitPrice,
                lineTotal: unitPrice * quantity
            };
        });
        const total = orderLines.reduce((sum, line) => sum + line.lineTotal, 0);

        const [orderResult] = await connection.execute(
            `INSERT INTO customer_orders
                (customer_name, phone, fulfilment, delivery_address, total)
             VALUES (?, ?, ?, ?, ?)`,
            [name, customerPhone, fulfilment, fulfilment === "Delivery" ? deliveryAddress : null, total]
        );
        const orderId = orderResult.insertId.toString();
        const orderPlaceholders = orderLines.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");
        const orderValues = orderLines.flatMap((line) => [
            orderId,
            line.product.id,
            line.product.name,
            line.quantity,
            line.unitPrice,
            line.lineTotal
        ]);
        await connection.execute(
            `INSERT INTO order_items
                (order_id, product_id, product_name, quantity, unit_price, line_total)
             VALUES ${orderPlaceholders}`,
            orderValues
        );
        await connection.commit();
        response.status(201).json({
            orderId,
            total,
            items: orderLines.map((line) => ({
                name: line.product.name,
                quantity: line.quantity,
                lineTotal: line.lineTotal
            }))
        });
    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            console.error("Could not roll back failed order transaction:", rollbackError);
        }
        console.error("Could not save order to MySQL:", error);
        response.status(503).json({ error: "We couldn't save your order. Please try again shortly." });
    } finally {
        if (connection) connection.release();
    }
});

app.use((error, _request, response, _next) => {
    console.error("Request could not be processed:", error);
    if (response.headersSent) return;
    const status = error.type === "entity.parse.failed" ? 400 : 500;
    response.status(status).json({
        error: status === 400 ? "Request body must contain valid JSON." : "An unexpected server error occurred."
    });
});

app.listen(port, "0.0.0.0", () => {
    console.log(`Chipz Inn is running at http://localhost:${port}`);
});

async function closeServer() {
    await pool.end();
    process.exit(0);
}

process.on("SIGINT", closeServer);
process.on("SIGTERM", closeServer);
