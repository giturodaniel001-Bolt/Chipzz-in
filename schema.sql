CREATE DATABASE IF NOT EXISTS chipz_inn
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE chipz_inn;

CREATE TABLE IF NOT EXISTS menu_items (
    id VARCHAR(50) NOT NULL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    price INT UNSIGNED NOT NULL,
    image_url VARCHAR(1000) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX menu_items_category_available_order (category, is_available, sort_order)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customer_orders (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    fulfilment ENUM('Pickup', 'Delivery') NOT NULL,
    delivery_address VARCHAR(500) NULL,
    total INT UNSIGNED NOT NULL,
    status ENUM('Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled')
        NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX customer_orders_status_created (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id VARCHAR(50) NOT NULL,
    product_name VARCHAR(120) NOT NULL,
    quantity SMALLINT UNSIGNED NOT NULL,
    unit_price INT UNSIGNED NOT NULL,
    line_total INT UNSIGNED NOT NULL,
    CONSTRAINT order_items_order_fk
        FOREIGN KEY (order_id) REFERENCES customer_orders (id) ON DELETE CASCADE,
    CONSTRAINT order_items_product_fk
        FOREIGN KEY (product_id) REFERENCES menu_items (id),
    INDEX order_items_order (order_id)
) ENGINE=InnoDB;

INSERT INTO menu_items (id, name, category, description, price, image_url, sort_order, is_available)
VALUES
    ('krusher', 'Chocolate Krusher', 'Drinks & Krushers', 'Cool, creamy and blended with chocolate.', 450, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=720&q=80', 1, TRUE),
    ('lemonade', 'Fresh Lemonade', 'Drinks & Krushers', 'A bright, refreshing citrus cooler.', 250, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=720&q=80', 2, TRUE),
    ('streetwise', 'Streetwise 2', 'Streetwise & Chicken Meals', 'Two pieces of crispy chicken with fries.', 650, 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=720&q=80', 3, TRUE),
    ('chicken-meal', 'Chicken & Chips', 'Streetwise & Chicken Meals', 'Golden fries with a juicy chicken piece.', 780, 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=720&q=80', 4, TRUE),
    ('box-meal', 'The Big Box', 'Box Meals', 'Chicken, fries and sides in one happy box.', 1050, 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=720&q=80', 5, TRUE),
    ('burger', 'Classic Chicken Burger', 'Burgers & Wraps', 'Crispy chicken, fresh lettuce and house sauce.', 690, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=720&q=80', 6, TRUE),
    ('wrap', 'Chicken Street Wrap', 'Burgers & Wraps', 'Tender chicken and crunchy salad, wrapped up.', 620, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=720&q=80', 7, TRUE),
    ('spicy-burger', 'Spicy Crunch Burger', 'Burgers & Wraps', 'A little kick, a lot of crunch. Made fresh.', 750, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=720&q=80', 8, TRUE)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    category = VALUES(category),
    description = VALUES(description),
    price = VALUES(price),
    image_url = VALUES(image_url),
    sort_order = VALUES(sort_order),
    is_available = VALUES(is_available);
