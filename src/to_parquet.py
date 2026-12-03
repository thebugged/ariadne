"""Convert the raw Kaggle CSVs to typed Parquet with PySpark.

The raw transactions file is ~3.3 GB of text with 64-character customer
hashes. Parquet with integer keys is about a tenth of the size and loads in
seconds, so every later step reads from data/parquet/.

    python src/to_parquet.py
"""
from pathlib import Path

from pyspark.sql import SparkSession, functions as F

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data"
OUT = RAW / "parquet"


def spark_session():
    return (
        SparkSession.builder.appName("ariadne")
        .master("local[*]")
        .config("spark.driver.memory", "2g")
        .config("spark.sql.shuffle.partitions", "16")
        .config("spark.ui.showConsoleProgress", "false")
        .getOrCreate()
    )


def main():
    spark = spark_session()
    spark.sparkContext.setLogLevel("ERROR")

    # Customer ids are long hashes; xxhash64 gives a compact 64-bit key.
    tx = (
        spark.read.csv(str(RAW / "transactions_train.csv"), header=True)
        .select(
            F.to_date("t_dat").alias("t_dat"),
            F.xxhash64("customer_id").alias("customer"),
            F.col("article_id").cast("int").alias("article_id"),
            F.col("price").cast("float").alias("price"),
            F.col("sales_channel_id").cast("tinyint").alias("channel"),
        )
    )
    tx.repartition(8).write.mode("overwrite").parquet(str(OUT / "transactions"))

    customers = (
        spark.read.csv(str(RAW / "customers.csv"), header=True)
        .select(
            F.xxhash64("customer_id").alias("customer"),
            F.col("age").cast("tinyint").alias("age"),
            "club_member_status",
            "fashion_news_frequency",
        )
    )
    customers.coalesce(1).write.mode("overwrite").parquet(str(OUT / "customers"))

    articles = (
        spark.read.csv(str(RAW / "articles.csv"), header=True, multiLine=True, escape='"')
        .withColumn("article_id", F.col("article_id").cast("int"))
    )
    articles.coalesce(1).write.mode("overwrite").parquet(str(OUT / "articles"))

    spark.stop()


if __name__ == "__main__":
    main()
