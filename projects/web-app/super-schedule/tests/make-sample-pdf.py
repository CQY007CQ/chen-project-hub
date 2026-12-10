#!/usr/bin/env python3
"""生成一份结构完整的合成课表 PDF，供 PDF 导入链路做回归。

为什么需要它：仓库不能放真实课表（属个人信息），但 PDF 解析是项目核心能力，
没有可复现样本就没法验证解析器。这里用 reportlab 的 STSong-Light 中文字体
画一张与企业微信导出格式接近的表：星期表头 + 每格「课程名 / (X-Y节) 周次 / 教室 教师」。

生成物 tests/fixtures/sample-schedule.pdf 直接提交进仓库，测试脚本零依赖读它，
使用者不需要装 Python 或 reportlab 也能复现导入链路。

用法（只在需要改动样本时执行）：
    python3 tests/make-sample-pdf.py
依赖：reportlab（pip install reportlab）
"""
import os

from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "sample-schedule.pdf")

# 7 个表头的 x 中心与列宽，和真实课表一样等距
X0, COL_W = 90.0, 72.0
TOP = 740.0          # 表头基线
ROW_STEP = 62.0      # 每个课程块占的纵向间距

DAYS = ["星期一", "星期二", "星期三", "星期四", "星期五"]

# 每门课：(星期下标 0-6, 起始节, 结束节, 课程名, 周次, 教室, 教师)
COURSES = [
    (0, 1, 2, "高等数学", "1-16", "教学楼A101", "张明"),
    (0, 3, 4, "大学英语", "1-16", "教学楼B202", "李华"),
    (0, 5, 6, "线性代数", "1-8", "教学楼C305", "王强"),
    (1, 1, 2, "程序设计基础", "1-16", "实验楼D112", "赵伟"),
    (1, 3, 4, "大学物理", "1-16", "教学楼B112", "陈静"),
    (2, 1, 2, "体育与健康", "1-16", "体育馆", "刘洋"),
    (2, 3, 4, "中国近现代史纲要", "1-10", "教学楼A208", "孙丽"),
    (3, 1, 2, "高等数学", "1-16", "教学楼A101", "张明"),
    (3, 5, 6, "形势与政策", "1-8", "教学楼C501", "周涛"),
    (4, 3, 4, "软件工程导论", "1-16", "教学楼D404", "吴敏"),
]


def main():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
    c = canvas.Canvas(OUT, pagesize=A4)
    c.setTitle("sample-schedule")

    # 表头
    c.setFont("STSong-Light", 11)
    for i, day in enumerate(DAYS):
        c.drawCentredString(X0 + i * COL_W, TOP, day)

    # 课程格：每格三行，第一行课程名，第二行节次 + 周次，第三行教室 + 教师
    # ⚠️ 必须让文字**落在自己那一列的表头范围内**：表头是 centred 在 X0+i*COL_W，
    #    课程格若也用 centred，长名字会左右各溢出半宽跨进邻列；若用左对齐但起点
    #    不在列心附近，整格会被解析器归到隔壁列（实测「体育馆」那格取到了右列
    #    的 A101）。这里用「列心 - 半列宽 + 6」做左边界，保证整行文字都在本列内。
    used_rows = {}
    for day, start, end, name, weeks, room, teacher in COURSES:
        row = used_rows.get(day, 0)
        used_rows[day] = row + 1
        y = TOP - ROW_STEP - row * (ROW_STEP * 2)
        left = X0 + day * COL_W - 26
        c.setFont("STSong-Light", 9)
        c.drawString(left, y, name)
        c.setFont("STSong-Light", 7.2)
        c.drawString(left, y - 11, "（%d-%d节）%s周" % (start, end, weeks))
        c.drawString(left, y - 22, "%s 教师:%s" % (room, teacher))

    c.showPage()
    c.save()
    print("已生成 " + OUT)


if __name__ == "__main__":
    main()
