<div align="center">
  <br />
    <a href="https://ariadnefeed.netlify.app">
      <img src="images/banner.png" alt="Ariadne banner">
    </a>
  <br />

  <div>
    <img src="https://img.shields.io/badge/-PySpark-black?style=for-the-badge&logoColor=white&logo=apachespark&color=E25A1C" alt="pyspark" />
    <img src="https://img.shields.io/badge/-PyTorch-black?style=for-the-badge&logoColor=white&logo=pytorch&color=EE4C2C" alt="pytorch" />
    <img src="https://img.shields.io/badge/-FAISS-black?style=for-the-badge&logoColor=white&logo=meta&color=0467DF" alt="faiss" />
    <img src="https://img.shields.io/badge/-LightGBM-black?style=for-the-badge&logoColor=white&color=3BA55C" alt="lightgbm" />
    <img src="https://img.shields.io/badge/-JavaScript-black?style=for-the-badge&logoColor=white&logo=javascript&color=F7DF1E" alt="javascript" />
    <img src="https://img.shields.io/badge/-Jupyter-black?style=for-the-badge&logoColor=white&logo=jupyter&color=F37626" alt="jupyter" />
  </div>

  <h3 align="center">Ariadne</h3>

   <div align="center">
A fashion recommender trained on 31.8 million H&M purchases, with a clothing feed that learns your taste as you browse and lets older saves fade so it keeps up when your style changes.
    </div>
</div>
<br/>

**Dataset(s)** 🗃️
- [H&M Personalized Fashion Recommendations](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations) (Kaggle): two years of purchases from 1.36M customers across 105k products, with product details and photos

## What's in it
- **`analysis.ipynb`**: the full walkthrough, written for someone who hasn't seen the data. It explores all 31.8M purchases with PySpark, frames the problem, then builds and evaluates each stage of the recommender.
- **The web app** (`web/`): a four-page site that ranks about 1,200 H&M products in the browser using the trained model.
  - **Browse**: a feed ranked by your taste. Save items and it re-ranks, filter by department, or start as one of five real H&M customers.
  - **Your taste**: everything you've saved, with how much each save still counts. Skip ahead a week to watch older saves fade, and tune how fast they fade.
  - **How it works**: the model and results in plain words.

## How it works
1. **Explore.** Spark aggregates every transaction. Two findings shape the model: popularity turns over within weeks, and a customer's next purchase matches a product type from their last 30 days far more often (35%) than from any older month (24 to 30%).
2. **Retrieve.** A two-tower model learns a 64-number vector for every product from its id and attributes. A customer's taste is the recency-weighted average of the vectors of what they bought, so it can be updated the moment they buy something new. FAISS searches about 12k recently sold products, with popularity added as an extra dimension so one search combines similarity and what's selling.
3. **Rank.** About 90 candidates per customer (two-tower, repurchase and popular) are re-ordered by a LightGBM `lambdarank` model using item and customer features built in PySpark, plus pair features such as how recently the customer bought that exact product.
4. **Stream.** A Spark Structured Streaming job reads purchase events in micro-batches and folds each one into the customer's taste: fade the stored vector by the time since their last event, then add the new item.

Results on the last week of data (20,000 customers who bought that week and had bought before):

| Model | MAP@12 | NDCG@12 | Recall@12 |
|---|---|---|---|
| Best sellers from last week | 0.0089 | 0.0162 | 0.0258 |
| Two-tower retrieval | 0.0147 | 0.0246 | 0.0381 |
| Two-tower + LightGBM ranker | **0.0337** | **0.0482** | **0.0660** |

## Setup & Installation
**Prerequisites**

Ensure the following are installed;
- [Git](https://git-scm.com/)
- [Python 3.10+](https://www.python.org/downloads/)
- [Java 11 or 17](https://adoptium.net/) (for PySpark)
- [Jupyter Notebook](https://jupyter.org/install) (or install the Jupyter extension on [Visual Studio Code](https://code.visualstudio.com/)) to open `analysis.ipynb`

<br/>
To set up this project locally, follow these steps:

1. Clone the repository:
```shell
git clone https://github.com/thebugged/ariadne.git
```

2. Change into the project directory:
```shell
cd ariadne
```

3. Install the required dependencies (only needed for the notebook):
```shell
pip install -r requirements.txt
```

4. To run the notebook, download the dataset from [Kaggle](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations/data) and unzip it into `data/`, so you have `data/transactions_train.csv` and `data/images/`. The product and customer tables are already in `data/parquet/`; the 3.3 GB transactions file and the 30 GB of photos are too large for the repository.
<br/>

## Running the application
1. The site loads its data with `fetch`, so serve it rather than opening the HTML directly:
```shell
cd web
python3 -m http.server 8000
```
The application will be available in your browser at http://localhost:8000.

2. To see how the model was built, open and run `analysis.ipynb`. The first run converts the CSVs to Parquet (about a minute); training the two-tower model takes a few minutes on a laptop CPU.

3. To rebuild the site's product photos after re-running the notebook:
```shell
python src/make_thumbs.py
```


## Limits
- Evaluation covers customers with earlier purchases. Customers with no history get the best-seller list, and the scores aren't comparable with the Kaggle leaderboard, which scores everyone.
- Retrieval finds about one in six of the items customers go on to buy, which caps what the ranker can do. More candidate sources would raise it.
- The site runs the retrieval step live in the browser; the LightGBM ranker is evaluated offline in the notebook.
- The streaming job runs locally against a folder of event files. It shows the update logic, not a deployed service.

<br/>

Banner and home page photo by [Alyssa Strohmann](https://unsplash.com/photos/TS--uNw-JqE) on Unsplash.
