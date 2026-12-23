# Démarrer avec Claude Code

Compte une demi-heure pour les étapes 1 à 3.

## 1. Préparer le PC (une fois)

1. Installe [Node.js](https://nodejs.org) 22.22 ou plus, [Git](https://git-scm.com) et Claude Code.
2. Crée un compte gratuit sur [Neon](https://neon.com) et [Cloudinary](https://cloudinary.com). Dans Neon, crée un projet `gnagnista`.
3. Décompresse ce dossier, par exemple dans `C:\projets\gnagnista`.
4. Dans PowerShell :

```powershell
cd C:\projets\gnagnista
copy .env.example .env
notepad .env
```

Colle l'adresse de la base Neon et les clés Cloudinary dans `.env`. Ne les colle jamais dans une discussion.

## 2. Créer le dépôt

Crée un dépôt **privé** sur GitHub, car il contient les photos et vidéos de Gnagna et de ses amies. Puis :

```powershell
git init -b main
git add .
git status
git commit -m "Kit de départ"
git remote add origin https://github.com/TON-COMPTE/gnagnista.git
git push -u origin main
```

Avant le commit, vérifie que `.env` n'apparaît pas dans `git status`.

## 3. Le socle, une seule session

```powershell
claude
```

Accepte la confiance du dossier et choisis Opus 5.6 avec `/model`. Écris ensuite :

> Lis prompts/0-socle.md et exécute-le.

Attends que le socle soit fini et envoyé sur `main` avant de continuer. C'est lui qui évite les conflits.

## 4. Trois sessions en parallèle

Ton PC a 8 Go de RAM : garde deux sessions en local et mets la troisième dans le cloud.

**Fenêtre 1, la boutique**

```powershell
claude --worktree boutique
```
> Lis prompts/A-boutique.md et exécute-le.

**Fenêtre 2, le serveur**

```powershell
claude --worktree serveur
```
> Lis prompts/B-serveur.md et exécute-le.

**Dans le cloud, l'admin.** Il travaille avec les données d'exemple, donc sans clé ni base. Connecte GitHub avec `/web-setup` si ce n'est pas fait, puis :

```powershell
claude --cloud "Lis prompts/C-admin.md et exécute-le."
```

Chaque session a sa copie du projet et sa branche. Si le PC ralentit, ferme l'une des deux fenêtres et reprends-la plus tard.

## 5. Fusionner

Dans l'ordre : serveur, admin, boutique. Demande à une session ouverte dans le dossier principal :

> Fusionne la branche worktree-serveur dans main, lance npm run check, et montre-moi les conflits avant de les résoudre.

Ensuite : `prompts/4-assemblage.md`, puis `prompts/6-mise-en-ligne.md`.

## 6. Quand Gnagna a ses comptes marchands

- **Wave** : colle son lien dans Admin, Plus, Réglages. Rien à coder.
- **Orange Money** : lance `prompts/5-activer-paiement.md`.

D'ici là, le site propose déjà le paiement : la cliente copie le numéro et le montant.

## Si ça bloque

- La discussion devient longue et Claude oublie : termine l'étape, fais un commit, ouvre une nouvelle session et relance le même prompt. `docs/avancement.md` lui dit où reprendre.
- Claude veut changer une règle du projet : c'est toi qui décides, puis on met à jour le fichier concerné.
- Un écran n'est pas assez beau : envoie une capture de la maquette et une du site, et demande les différences.
