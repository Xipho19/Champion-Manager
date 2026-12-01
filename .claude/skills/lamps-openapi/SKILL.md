---
name: lamps-openapi
version: "19"
description: >-
  Documents the Lamps creator open platform: creating an auth key in the
  developer console, looking up an existing workSessionId before upload, and
  calling the work upload API with the auth_key header.
  Use when the user asks about the open platform, 开放平台, 开放接口, auth_key,
  认证 Key, title, 游戏名称, worksSessionId, or uploading works via
  /creator/openapi/upload.
---

# Lamps 开放平台

主机：`https://lamps-api.hoorahgo.com`

调用开放接口时，在请求头 `auth_key` 传入认证 Key。不要编写或复述认证 Key 的创建、列表、删除接口。

## 获取认证 Key

只说明登录开发者平台之后的页面操作：

1. 点击侧栏「设置」。
2. 切换到「开发设置」。
3. 点击「创建 Key」，选择过期时间后确认创建。
4. 在弹窗中立即复制完整 Key。完整 Key 只展示这一次，关闭后列表只显示前几位。

## 本地认证 Key

不要把认证 Key 写进游戏代码，不要发在对话里，不要提交到 git，不要在回复、日志或命令回显中打印 Key。

上传前先在项目根目录和用户主目录里找已经存放认证 Key 的本地配置，例如 `.env`、`.env.local`、其它 `.env.*`，以及 `.lamps/auth-key`。变量名不限定，能看出是认证 Key 即可。值为空，或仍是「在此粘贴认证 Key」，算没有。

找到就用该值作为请求头 `auth_key`。不要另建一份配置，也不要让用户重写。

都没有时，才创建项目 `.lamps/auth-key`，内容只有一行 `在此粘贴认证 Key`。已有内容不要覆盖。把实际存放 Key 的配置文件写进项目 `.gitignore`。然后引导用户：按上一节创建 Key 并立刻复制，写进已有的环境配置，或替换占位文字。不要向用户索要把 Key 贴到对话里。

## 上传前先取得作品 id

同一份游戏只对应一个作品。不带 `worksSessionId` 上传会新建另一款游戏，版本从 `0.1.0` 重新开始。更新已有游戏时必须先拿到作品 id，再上传。

`workSessionId` 是字符串 UUID。请求字段名是 `worksSessionId`，响应和列表字段名是 `workSessionId`。不要把它当成数字，不要编造。

按这个顺序查找，找到就停：

1. 读项目根目录 `.lamps/work-session-id`。文件只有一行 UUID。空文件、占位文字、不是 UUID 都算没有。
2. 没有文件时，用当前游戏名称查询作品列表。列表的 `title` 是包含匹配，选定前必须再比对标题完全一致。
   - 恰好一条：用它的 `workSessionId`，写入 `.lamps/work-session-id`。
   - 多条：不要上传。把每条的 `workSessionId`、`title`、`miniGameId` 告诉用户，等用户指定要更新哪一条。
   - 零条：这是第一次创建。

这个文件要留在项目里，下次上传继续用。不要写进 `.gitignore`。`.gitignore` 只忽略存放认证 Key 的文件。

## 查询已有作品

`GET https://lamps-api.hoorahgo.com/creator/openapi/works`

请求头 `auth_key`。查询参数：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 否 | 游戏名称，包含匹配。上传前查询时传入当前游戏名称 |
| `page` | 否 | 页码，从 1 开始，默认 1 |
| `size` | 否 | 每页数量，默认 20，最大 100 |

返回当前认证 Key 所属开发者的全部作品，包含还没有上架的草稿。作品在 `data.dataList`。`total` 大于本页条数时继续翻页，直到查完再判断匹配条数。

成功时 `code` 为 `0`：

```json
{
  "code": 0,
  "msg": "",
  "data": {
    "dataList": [
      {
        "workSessionId": "00000000-0000-0000-0000-000000000000",
        "title": "游戏名称",
        "reviewStatus": "none",
        "miniGameId": null
      }
    ],
    "total": 1
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `workSessionId` | 作品 id，上传时作为 `worksSessionId` |
| `title` | 游戏名称 |
| `reviewStatus` | 审核状态 |
| `miniGameId` | 已有游戏 id。还没有游戏时为空 |

```bash
curl "https://lamps-api.hoorahgo.com/creator/openapi/works?title=游戏名称&page=1&size=100" \
  -H "auth_key: <认证 Key>"
```

## 上传作品

`POST https://lamps-api.hoorahgo.com/creator/openapi/upload`

`Content-Type: multipart/form-data`

上传单个 HTML 文件，或包含作品的 ZIP 压缩包。上传后进入审核。

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `file` | 是 | 作品文件，单个 html 或 zip |
| `worksSessionId` | 更新时必填 | 已有作品 id。传入则修改该作品 |
| `title` | 首次创建时必填 | 游戏名称。已有 `worksSessionId` 时可以不传 |

只有确认这是第一次创建、列表里没有同名作品时，才可以不传 `worksSessionId`。创建成功后，立刻把响应里的 `workSessionId` 写入 `.lamps/work-session-id`。之后每次上传都走修改。

成功时 `code` 为 `0`：

```json
{
  "code": 0,
  "msg": "",
  "data": {
    "gameReviewId": 0,
    "workSessionId": "00000000-0000-0000-0000-000000000000"
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `gameReviewId` | 游戏包 AI 审核记录 id |
| `workSessionId` | 作品 id，字符串 UUID |

### 创建

仅第一次。不传 `worksSessionId`，必须传 `title`。成功后写入 `.lamps/work-session-id`。

```bash
curl -X POST "https://lamps-api.hoorahgo.com/creator/openapi/upload" \
  -H "auth_key: <认证 Key>" \
  -F "file=@./game.zip" \
  -F "title=游戏名称"
```

### 修改

传入已取得的 `worksSessionId`。

```bash
curl -X POST "https://lamps-api.hoorahgo.com/creator/openapi/upload" \
  -H "auth_key: <认证 Key>" \
  -F "file=@./game.zip" \
  -F "worksSessionId=<workSessionId>"
```
