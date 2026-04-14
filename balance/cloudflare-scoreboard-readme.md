# Cloudflare Scoreboard

## 1. Creer la base D1

```bash
wrangler d1 create le-rift-prod
```

Recopie le `database_id` retourne par Cloudflare dans [wrangler.toml](/Users/guillaumesinclair/Desktop/Le_Rift/wrangler.toml).

## 2. Appliquer la migration

```bash
wrangler d1 migrations apply le-rift-prod
```

## 3. Deploy sur Pages

Le projet utilise les Functions dans `functions/api/*` et la base D1 via le binding `DB`.

Si ton site est deja sur Cloudflare Pages:

1. lie le repo ou le dossier
2. definis la sortie build sur la racine du projet
3. ajoute le binding D1 `DB`
4. associe ton domaine perso

## 4. Endpoints disponibles

- `GET /api/leaderboard?limit=10`
- `POST /api/score`

## 5. Hypothese actuelle

Le score client est calcule comme:

```text
score = vague * 1000 + kills * 50 + degats_infliges - tours * 15
```

Tu peux changer cette formule dans [scoreboard-service.js](/Users/guillaumesinclair/Desktop/Le_Rift/js/game/scoreboard-service.js).
