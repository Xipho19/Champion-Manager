---
name: lamps-data-dictionary
version: "19"
description: 解释平台的 字段名称的含义 与获取方式。在需要理解 Lamps 平台字段，或用户询问这些数据是什么、从哪里获取时使用。
---

# Lamps 数据字典

解释下列数据时只使用这里的定义。没有列出的字段不要自行补充含义。需要作品 ID 或认证 Key 时，按对应条目的获取方式取得，不要编造。

# Lamps创作者平台

Lamps的游戏创作平台，当前的用户都是在该平台内。平台地址：https://maker.lampsgame.com/maker/#/workbench

# workSessionId

Lamps创作者平台的游戏作品ID。

获取方式：

- 方式一、上传前读取项目根目录 `.lamps/work-session-id`。文件只有一行，内容是字符串 UUID。
- 方式二、上传前调用开放平台 `GET /creator/openapi/works`，用游戏名称精确匹配返回的 `title`，取 `workSessionId`。
- 方式三、第一次上传成功后，接口返回该数据。拿到后立刻写入 `.lamps/work-session-id`。
- 方式四、在创作者平台的作品管理页面中获取。

`workSessionId` 是字符串，不是数字。同一款游戏之后的上传必须带上已有 id。列表里已经有同名作品时，不要因为手头没有 id 就新建。

# auth_key

Lamps创作者平台开放平台的鉴权token，用于直接调用服务使用。

获取方式：

1. 进入创作者平台，点击侧栏「设置」。
2. 切换到「开发设置」。
3. 点击「创建 Key」，选择过期时间后确认创建。
4. 在弹窗中立即复制完整 Key。完整 Key 只展示这一次，关闭后列表只显示前几位。

只说明上述页面操作。不要编写或复述认证 Key 的创建、列表、删除接口。
