import {pool as db} from '../Config/database.js';

exports.creatSale = async (req, res) => {
    const { items } = req.body; // Sao varios itens?
    const userID = req.user.id;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        let total = 0;

        for(let item of items) {
            const product = await client.query("SELECT * FROM products WHERE id =$1", [item.id_produto]);
            
            if (product.rows.length === 0){
                throw new Error("Produto nao encontrado")
            }
            
            if(product.rows[0].quantidade < item.quantidade){
                throw new Error("Estoque insuficiente");
            }
            total += product.rows[0].preco_vendas * item.quantidade;
        }
        const sale = await client.query(
            "INSERT INTO sales (DataTransfer, id_usuario, total) VALUES(NOW(), $1, $2) RETURNIG *", [userID, total]
        );

        const saleId = sale.rows[0].id;
        
        for (let item of items) {
            const product = await client.query(
                "SELECT * FROM products WHERE id =$1", [item.id_produto]
            );

            const preco = product.rows[0].preco_vendas;

            await client.query(
                "INSERT INTO sale_items (id_venda, id_produto, quantidade, preco_unitatio) VALUES ($1,$2,$3,$4)"[saleId, item.id_produto, item.quantidade, preco]
            );

            await client.query(
                "UPDATE products SET quantidade = quantidade -$1 WHERE id = $2", [item.quantidade, item.id_produto]
            );

        }

        await client.query("COMMIT");

        res.status(201).json({
            message:"Venda registrada com sucesso",
            saleId
        });
        } catch (error){
            await client.query("ROLLBACK");

            res.status(400).json({
                error:error.message
            });
        } finally {
            client.release();
        }
        
};


exports.getSalesByPeriod= async (req, res) =>{
    const { start, end } =req.query;
    
    try {
        const sales =await pool.query(`SELECT * FROM sales WHERE data BETWEEN $1 AND $2 ORDER BY data DESC`, [start, end]);

        res.status(200).json(sales.rows);
 
   } catch (error){
    res.status(500).json({
        error:"Erro ao buscar vendas"
    });
   }
};