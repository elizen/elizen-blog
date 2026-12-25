---
title: 蓝色港湾，晒娃上瘾
date: 2020-04-13
slug: 0412lsgw
permalink: /posts/2020/04/0412lsgw/
description: 折腾了一上午，终于搞定了在博客内插入指定文件夹内的图片，之前不报错，也不显示，原来是没有在single.html里加上引入 PATH 的代码： 搞定之后爽歪歪。 接下来准备研究一下瀑布流和灯箱效果了。
tags:
  - photos
theme: digital-craft
privacy: public-safe
draft: false
featured: false
---

折腾了一上午，终于搞定了在博客内插入指定文件夹内的图片，之前不报错，也不显示，原来是没有在`single.html`里加上引入 PATH 的代码：

``` go
`{{ .Render "path" }}`
```

搞定之后爽歪歪。

接下来准备研究一下瀑布流和灯箱效果了。
