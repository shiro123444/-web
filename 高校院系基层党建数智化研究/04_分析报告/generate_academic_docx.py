# -*- coding: utf-8 -*-
"""
生成 04_分析报告 综合分析报告 (正式学术格式)
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
import os


def create_synthesis_report():
    """生成综合分析报告（研究者观点）"""
    doc = Document()

    # 设置页面
    sections = doc.sections
    for section in sections:
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.left_margin = Cm(3.17)
        section.right_margin = Cm(3.17)
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)

    # 标题
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("数智化转型趋势下高校院系基层党建手段和载体创新综合研究报告")
    run.font.size = Pt(22)
    run.font.bold = True
    run.font.name = "黑体"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "黑体")

    # 副标题
    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run("——基于政策法规、学术文献与典型案例的系统研究")
    run.font.size = Pt(12)
    run.font.name = "仿宋"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "仿宋")

    doc.add_paragraph()

    # 一、研究背景与问题意识
    doc.add_heading("一、研究背景与问题意识", level=1)

    p = doc.add_paragraph()
    p.add_run(
        '在教育强国建设和教育数字化战略深入推进的时代背景下，高校基层党建工作的数智化转型已成为新时代高校党建研究的重要课题。本研究聚焦"高校院系基层党建手段和载体的创新"这一核心问题，系统梳理政策演变、分析学术研究动态、剖析典型案例实践，力图形成对这一问题的系统性认识。'
    )

    p = doc.add_paragraph()
    p.add_run("研究对象的界定：").bold = True
    p.add_run(
        "本研究的聚焦点是高校教师党员这一群体，不涉及学生党员。与学生党员相比，教师党员具有专业性强、流动性相对较低、党建工作与业务工作结合度高等特点，这决定了其党建手段和载体的创新路径具有独特性。"
    )

    # 二、政策演变的宏观图景
    doc.add_heading("二、政策演变的宏观图景", level=1)

    p = doc.add_paragraph()
    p.add_run(
        "从第四批到第五批党建双创政策的演进，可以清晰地看到政策层面对数智化转型的引导不断深化："
    )

    doc.add_heading("（一）政策信号：从隐性存在到显性要求", level=2)
    doc.add_paragraph(
        "第四批党建双创政策（2024年）：数智化手段作为辅助性工具存在于标杆院系和样板支部的创建过程中，尚未被明确写入验收指标。",
        style="List Bullet",
    )
    doc.add_paragraph(
        '第五批党建双创政策（2025年）：明确将"有较大影响力的宣传平台、网络阵地"作为重要成果形式，将"数据抓取、无感采集"纳入验收方式，体现了政策层面对数智化的显性要求。',
        style="List Bullet",
    )

    doc.add_heading("（二）政策框架：从单一向协同演进", level=2)
    doc.add_paragraph(
        '高校党建数智化转型政策与"人工智能+教育"行动计划、教育数字化战略等形成政策协同。《人工智能+教育行动计划》（2026年）提出的"教育智能大脑""精准管理"等理念，为党建数智化提供了技术路径和基础设施支撑。',
        style="List Bullet",
    )

    # 三、研究发现的理论阐释
    doc.add_heading("三、研究发现的核心观点", level=1)

    doc.add_heading('（一）关于"手段创新"的本质认识', level=2)

    p = doc.add_paragraph()
    p.add_run(
        '研究者认为，当前高校党建数智化转型中的"手段创新"呈现出"三重升级"的特征：'
    )

    doc.add_paragraph(
        "信息化的升级：从传统的OA系统、党务管理系统，向数据驱动决策升级",
        style="List Bullet",
    )
    doc.add_paragraph(
        '平台化的升级：从分散的工具应用，向综合性的"智慧党建平台"升级',
        style="List Bullet",
    )
    doc.add_paragraph(
        "智能化的升级：从规则驱动，向AI辅助决策、智能预警等深度应用升级",
        style="List Bullet",
    )

    p = doc.add_paragraph()
    p.add_run(
        '然而，必须清醒认识到，这"三重升级"始终应服务于党建工作的本质功能——实现党对高校的全面领导，夯实基层组织建设，提升党员教育管理质量。技术是手段，不是目的。'
    )

    doc.add_heading('（二）关于"载体创新"的类型分析', level=2)

    p = doc.add_paragraph()
    p.add_run("通过案例分析，研究者将当前高校党建数智化载体归纳为四种类型：")

    table = doc.add_table(rows=5, cols=4)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    headers = ["载体类型", "核心特征", "典型代表", "适用场景"]
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        cell.paragraphs[0].runs[0].bold = True

    data = [
        (
            "数据驾驶舱型",
            "数据整合与智能分析",
            "上海工程技术大学",
            "大型院系党委决策支撑",
        ),
        ("云支部型", "突破时空限制", "四川农业大学", "流动党员管理"),
        ("综合平台型", "服务集成与精准推送", "文华学院星火云", "全员覆盖式党员教育"),
        ("AI辅助型", "智能化应用", "探索中", "党务工作效能提升"),
    ]

    for row_idx, row_data in enumerate(data, start=1):
        for col_idx, cell_data in enumerate(row_data):
            table.rows[row_idx].cells[col_idx].text = cell_data

    doc.add_heading("（三）关于创新风险的前瞻性反思", level=2)

    p = doc.add_paragraph()
    p.add_run("研究者在肯定数智化转型价值的同时，必须提出若干值得警惕的风险：")

    doc.add_paragraph(
        "数据安全与隐私风险：党建信息涉及组织信息和个人敏感数据，智能化建设必须筑牢安全防线。",
        style="List Bullet",
    )
    doc.add_paragraph(
        '形式主义变异风险：警惕"指尖上的形式主义"，防止数字化手段反而加重基层负担。',
        style="List Bullet",
    )
    doc.add_paragraph(
        "数字鸿沟与服务公平风险：关注不善使用智能技术的老党员，避免技术应用造成新的不平等。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "技术依赖与组织能力弱化风险：避免党组织过度依赖技术工具而削弱自身的组织动员能力。",
        style="List Bullet",
    )

    # 四、对策建议
    doc.add_heading("四、深化创新的对策建议", level=1)

    doc.add_heading("（一）针对教育主管部门的建议", level=2)
    doc.add_paragraph(
        "建议一：制定《高校党建数智化建设指南》，明确技术应用的安全底线和效能评估指标。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议二：建立分类指导机制，针对不同类型、不同基础的高校院系提供差异化指导。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议三：搭建党建数智化经验交流平台，促进优秀案例的横向复制和纵向推广。",
        style="List Bullet",
    )

    doc.add_heading("（二）针对高校院系层面的建议", level=2)
    doc.add_paragraph(
        '建议一：坚持"需求导向"原则，从党建工作的实际痛点出发选择技术方案。',
        style="List Bullet",
    )
    doc.add_paragraph(
        '建议二：注重"线上+线下"融合，避免重线上轻线下的倾向。', style="List Bullet"
    )
    doc.add_paragraph(
        "建议三：加强党务工作者的数字素养培训，将其纳入干部培训体系。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议四：建立党建数智化应用的评估反馈机制，持续优化迭代。", style="List Bullet"
    )

    # 五、研究局限与展望
    doc.add_heading("五、研究局限与未来展望", level=1)

    p = doc.add_paragraph()
    p.add_run("本研究的局限性：").bold = True
    doc.add_paragraph(
        "案例来源主要依赖公开资料，缺乏对实践一线的深度访谈和田野调查。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "研究主要聚焦于本科院校，对高职院校的特点关注不够。", style="List Bullet"
    )
    doc.add_paragraph("对数智化转型的长期效果缺乏追踪研究。", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("未来研究展望：").bold = True
    doc.add_paragraph(
        "开展大样本的实证研究，建立党建数智化效果的评估指标体系。", style="List Bullet"
    )
    doc.add_paragraph(
        "深入探讨党建数智化与组织建设之间的互动机制。", style="List Bullet"
    )
    doc.add_paragraph(
        "研究数智化转型对党的基层组织政治功能的影响。", style="List Bullet"
    )

    # 结语
    doc.add_heading("六、结语", level=1)

    p = doc.add_paragraph()
    p.add_run(
        '高校院系基层党建手段和载体的数智化创新，是新时代党建工作的重要发展方向。这一创新既面临难得的机遇——政策支持有力、技术条件成熟、实践需求迫切，也面临诸多挑战——数据安全、形式主义风险、数字鸿沟等。唯有坚持"技术为党建服务"的根本原则，在创新发展中守正创新，才能真正实现以数字化赋能党建高质量发展的目标。'
    )

    # 保存
    output_dir = "/home/shiro/July/党/高校院系基层党建数智化研究/04_分析报告"
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "综合分析报告.docx")
    doc.save(output_path)
    print(f"综合分析报告已生成：{output_path}")


if __name__ == "__main__":
    create_synthesis_report()
