<div dir="rtl">

# study-site: سوّ موقع مذاكرة لأي مادة

سكيل لـ Claude ياخذ سلايدات مادتك واختباراتها السابقة، ويبني لك منها موقع مذاكرة كامل. الطريقة طالعة من ثلاث مواقع سويتها لموادي (إدارة مشاريع، برمجة، إدارة بيانات).

## وش يطلع لك

- ملخص لكل محاضرة، ومعه أخطاء الاختبار المشهورة
- أسئلة مشروحة: ليش الجواب صح، وليش اختيارك أنت غلط، والجملة معلّمة على السلايد نفسه
- رسمة تنبني خطوة خطوة، كل سؤال له الرسمة اللي تناسبه
- لمواد بايثون: الكود يشتغل سطر بسطر ويبيّن الذاكرة، وتقدر تكتب كودك وتفحصه
- بطاقات مذاكرة، اختبار تجريبي بوقت، الفاينلات السابقة لحالها، ومراجعة أخطائك
- لوحة إدارة: الزوار، أكثر الأسئلة أخطاء، البلاغات، تنبيه، إيقاف الموقع، وإخفاء أقسام
- يشتغل على الجوال والكمبيوتر، فاتح وداكن

## التركيب

في Claude Code اكتب:

</div>

```
/plugin marketplace add Fares1345/study-site-skills
/plugin install study-site@study-site-skills
```

<div dir="rtl">

أو حمّل `study-site.skill` من [صفحة الإصدارات](https://github.com/Fares1345/study-site-skills/releases) وأضفه في Claude من إعدادات السكيلز. الأفضل Claude Code لأنه يشغّل الموقع ويفحصه وينشره.

تحتاج على جهازك: Python 3.10 أو أحدث، وNode.js 22، ثم `pip install pymupdf pillow`.

## كيف تستخدمه

حط السلايدات والاختبارات في مجلد، افتح Claude Code فيه، واكتب مثلًا:

> سو لي موقع مذاكرة لمادة شبكات من السلايدات هذي. الفاينل من 5 إلى 11، وما فيه أسئلة تعريفات.

بعدها كمّل معه بالكلام العادي:

> ابدأ بمحاضرة وحدة عشان أشوفها أول

> السؤال هذا مو واضح، وضّح كيف طلع الجواب

> سو قسم للفاينلات بس

> انشره

## نصايح تفرق في الجودة

1. قل له وش داخل في الاختبار ووش مو داخل من البداية.
2. عطه الاختبارات السابقة، لأنها تبيّن وش يتكرر.
3. خله يخلص محاضرة وحدة وراجعها قبل ما يكمل الباقي.
4. إذا شيء ما عجبك قل له وش تبي بالضبط، والأفضل تعطيه مثال.
5. راجع الأسئلة بنفسك. السكيل يفحص الاقتباسات ويشغّل الأكواد، لكن ما يضمن إن كل سؤال صحيح.

السلايدات والاختبارات ملك أصحابها. تأكد إنه مسموح لك تنشرها، أو قل لـ Claude يخلي صور السلايدات برا الموقع.

</div>

---

# study-site: a study website for any course

A skill for Claude that turns your lecture slides and past papers into a complete study website. The method comes from three sites I built for my own courses in project management, Python and data management.

**What you get:** lecture summaries; questions that explain the right answer and your wrong one, with the sentence highlighted on its slide; pictures that build up step by step; Python code traced line by line; flashcards; timed mock exams; past finals; an admin panel. Phone and desktop, light and dark. The menu is in Arabic; questions can be in English, Arabic or both.

**Install in Claude Code**

```
/plugin marketplace add Fares1345/study-site-skills
/plugin install study-site@study-site-skills
```

Or download `study-site.skill` from [Releases](https://github.com/Fares1345/study-site-skills/releases) and add it in Claude's skill settings.

**You need:** Python 3.10+, Node.js 22, and `pip install pymupdf pillow`.

**Use:** open Claude Code in a folder with your slides and say *"Build me a study site for this course. The final covers lectures 5 to 11."*

**What is checked for you:** every quote is found on its slide, every code answer is run in Python, every writing task is tested against its own solution, and question ids cannot disappear by accident. Whether a question is clear and fair still needs a person to read it.

**Look at an example without your own slides**

```
python skills/study-site/scripts/new_site.py demo --id net101 --code NET101 --title "Computer Networks" --example
python skills/study-site/scripts/build.py demo
cd demo && npm install && npm run dev
```

Slides and papers belong to their authors. Make sure you may publish them, or tell Claude to keep the slide images out.

## License

MIT for this repository. Alexandria and JetBrains Mono fonts: SIL Open Font License 1.1. CodeMirror: MIT. Their licence files are next to them. Python in the browser is loaded from the Pyodide project's CDN.
