# walmart-raid

##### Deployed site: https://walmart-raid.maxime-samuel-wingman.workers.dev


##### Run locally

```shell
npx --yes wrangler@4 dev --port 8787
```

##### Deploy to Cloudflare

1. Log in to your own Cloudflare account:

   ```shell
   npx --yes wrangler@4 login
   ```

2. Check that you are logged in to the right account:

   ```shell
   npx --yes wrangler@4 whoami
   ```

3. Deploy:

   ```shell
   npx --yes wrangler@4 deploy
   ```