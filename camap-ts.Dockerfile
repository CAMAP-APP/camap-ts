# Les étapes « deps-* » ne copient que les package.json : tant que ces fichiers ne changent pas,
# les dépendances viennent du cache et seul le code est recompilé.
# api-core et front-core sont installés et compilés en parallèle.

# ---------- outils ----------
FROM node:24.23.0-slim AS tools

RUN apt-get update && apt-get install -y \
    g++ libconfig-tiny-perl libtest-script-perl make python3 git && \
    rm -rf /var/lib/apt/lists/*

RUN adduser --disabled-password --disabled-login --gecos "InterAMAP user" --home /home/interamap interamap
WORKDIR /srv
RUN chown interamap:interamap /srv
USER interamap

# ---------- dépendances ----------
# Remplace le « postinstall » du package.json racine, qui installe tous les packages à la suite
FROM tools AS deps-common
COPY --chown=interamap:interamap ./package.json ./package-lock.json /srv/
COPY --chown=interamap:interamap ./packages/camap-common/package.json ./packages/camap-common/package-lock.json /srv/packages/camap-common/
RUN npm install --ignore-scripts --no-audit --no-fund --fetch-retries 4 && \
    npm install --ignore-scripts --no-audit --no-fund --fetch-retries 4 --prefix packages/camap-common && \
    npm cache clean --force

FROM deps-common AS deps-api
COPY --chown=interamap:interamap ./packages/api-core/package.json ./packages/api-core/package-lock.json /srv/packages/api-core/
RUN npm install --ignore-scripts --no-audit --no-fund --fetch-retries 4 --prefix packages/api-core && \
    npm rebuild bcrypt --prefix packages/api-core && \
    npm cache clean --force

FROM deps-common AS deps-front
COPY --chown=interamap:interamap ./packages/front-core/package.json ./packages/front-core/package-lock.json /srv/packages/front-core/
RUN npm install --ignore-scripts --no-audit --no-fund --fetch-retries 4 --prefix packages/front-core && \
    npm cache clean --force

# ESLint, Prettier et TypeScript, à la racine, ne servent pas à l'exécution
FROM deps-common AS deps-runtime
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund

# ---------- compilation ----------
FROM deps-common AS build-common
COPY --chown=interamap:interamap ./packages/camap-common/ /srv/packages/camap-common/
RUN npm run build:common

FROM deps-api AS build-api
COPY --chown=interamap:interamap ./orm*.js /srv/
COPY --chown=interamap:interamap ./.env.sample /srv/.env
COPY --chown=interamap:interamap ./public/ /srv/public/
COPY --chown=interamap:interamap --from=build-common /srv/packages/camap-common/dist/ /srv/packages/camap-common/dist/
COPY --chown=interamap:interamap ./packages/api-core/ /srv/packages/api-core/
RUN npm run build:api && test -d packages/api-core/mails/dist
# Fichiers de l'image finale, sans les dépendances (copiées à part, voir plus bas)
RUN mkdir -p /srv/out/mails && \
    cp -a packages/api-core/mails/dist /srv/out/mails/dist && \
    tar --exclude=node_modules -cf - package.json package-lock.json orm*.js .env packages/api-core packages/camap-common | tar -xf - -C /srv/out

FROM deps-front AS build-front
COPY --chown=interamap:interamap ./.env.sample /srv/.env
COPY --chown=interamap:interamap ./public/ /srv/public/
COPY --chown=interamap:interamap --from=build-common /srv/packages/camap-common/dist/ /srv/packages/camap-common/dist/
COPY --chown=interamap:interamap ./packages/front-core/ /srv/packages/front-core/
# Déclaré ici et pas plus haut : il change à chaque commit et invaliderait le cache des dépendances
ARG GIT_COMMIT_SHORT=unknown
RUN GIT_COMMIT_SHORT=${GIT_COMMIT_SHORT} npm run build:front

# ---------- runtime ----------
FROM node:24.23.0-slim

LABEL org.opencontainers.image.authors="InterAMAP44 inter@amap44.org"
LABEL org.opencontainers.image.vendor="InterAMAP 44"
LABEL org.opencontainers.image.source="https://github.com/CAMAP-APP/camap-ts"
LABEL org.opencontainers.image.licenses="GPL-3.0-or-later"
LABEL description="Camap nest container"
LABEL org.opencontainers.image.description="Container 2/3 de l'application Camap (camap-ts)"

RUN adduser --disabled-password --disabled-login --gecos "InterAMAP user" --home /home/interamap interamap
RUN apt-get update && apt-get install -y \
		libconfig-tiny-perl \
		virtual-mysql-client-core \
		procps \
		&& rm -rf /var/lib/apt/lists/*
ENV TZ="Europe/Paris" \
	NODE_ENV="production"

RUN echo "Europe/Paris" > /etc/timezone

WORKDIR /srv
RUN install -d -o interamap -g interamap -m 0775 /srv/src

# Dépendances de l'API : couches inchangées, donc ni exportées ni téléchargées de nouveau, tant que
# les package.json ne changent pas. Celles du front ne servent qu'à la compilation.
COPY --from=deps-runtime --chown=interamap:interamap /srv/node_modules/ /srv/node_modules/
COPY --from=deps-common --chown=interamap:interamap /srv/packages/camap-common/node_modules/ /srv/packages/camap-common/node_modules/
COPY --from=deps-api --chown=interamap:interamap /srv/packages/api-core/node_modules/ /srv/packages/api-core/node_modules/

COPY --chown=interamap:interamap ./scripts/ /srv/scripts/
COPY --from=build-api --chown=interamap:interamap /srv/out/ /srv/
COPY --from=build-front --chown=interamap:interamap /srv/public/ /srv/public/

USER interamap

CMD ["node", "packages/api-core/dist/main.js"]
