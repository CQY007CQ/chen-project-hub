# 数据说明

应用的数据全部以内联 JavaScript 对象的形式放在 `src/sports-health.html` 里，包括运动类型表 `SPORTS`、动作库 `LIBRARY`、动画模板 `MOTION_TPL`、食物营养表 `FOOD_DB` 和食物别名表 `FOOD_ALIAS`。这样单文件打开就能用，不需要额外加载数据文件，也不需要在运行时拼接。用户在界面上产生的记录保存在浏览器本地存储中，不写入仓库。测试脚本 `tests/test_data.js` 会从源码抽取这些对象并验证条目数和引用自洽。
