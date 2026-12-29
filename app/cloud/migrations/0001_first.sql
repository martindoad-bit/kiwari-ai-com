-- who：邮箱的散列。库里没有一个地方写着邮箱、验证码、登录凭据的原文。
-- 时间都是秒。

-- 一个人一份记录：压缩过的一串字，云上看不懂也不看
CREATE TABLE box (who TEXT PRIMARY KEY, v INTEGER NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;

-- 发出去还没用的验证码，一个人只有最近的一个
CREATE TABLE codes (who TEXT PRIMARY KEY, hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL) WITHOUT ROWID;

-- 登录着的设备
CREATE TABLE keys (hash TEXT PRIMARY KEY, who TEXT NOT NULL, seen INTEGER NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX keys_who ON keys (who);

-- 记次数。k：哪一样、谁、哪一段时间。照地址记的，who 是空的，地址也只有散列
CREATE TABLE hits (k TEXT PRIMARY KEY, who TEXT NOT NULL, n INTEGER NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX hits_who ON hits (who);
