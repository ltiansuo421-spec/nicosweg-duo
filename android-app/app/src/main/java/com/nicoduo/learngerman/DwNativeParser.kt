package com.nicoduo.learngerman

import android.text.Html
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.net.URLDecoder
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream

/**
 * Standalone Native Kotlin DW Learn German Parser (runs directly on the Android phone, zero PC proxy needed).
 * Mirrors server/dw_proxy.py: fetches real https://learngerman.dw.com Apollo SSR pages,
 * safely percent-encodes UTF-8 German paths (ä/ö/ü/ß), and extracts all 7 real DW exercise types + inline videos.
 */
object DwNativeParser {
    private const val UPSTREAM = "https://learngerman.dw.com"
    private val APOLLO_REGEX = Regex("""window\.__APOLLO_STATE__\s*=\s*(\{.*?\});?\s*</script>""", RegexOption.DOT_MATCHES_ALL)
    private val BLANK_TOKEN_REGEX = Regex("""#(?:ps|p|w|b)#""")
    private val NEWLINE_TAG_REGEX = Regex("""<(?:br|/p|/div)\s*/?>""", RegexOption.IGNORE_CASE)
    private val HTML_TAG_REGEX = Regex("""<[^>]+>""")

    private val courseCache = ConcurrentHashMap<String, String>()
    private val lessonCache = ConcurrentHashMap<String, String>()
    private val pool = Executors.newFixedThreadPool(6)

    private fun encodeDwUrl(path: String): String {
        val clean = if (path.startsWith("/")) path else "/$path"
        val decoded = try {
            URLDecoder.decode(clean, "UTF-8")
        } catch (_: Exception) {
            clean
        }
        val uri = URI("https", "learngerman.dw.com", decoded, null)
        return uri.toASCIIString()
    }

    fun fetchTextUrl(fullUrl: String): String {
        val conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 18000
            readTimeout = 20000
            instanceFollowRedirects = true
            setRequestProperty(
                "User-Agent",
                "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"
            )
            setRequestProperty("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
            setRequestProperty("Accept-Language", "en-US,en;q=0.9,de;q=0.8")
            setRequestProperty("Accept-Encoding", "gzip")
        }
        try {
            val stream = if ("gzip".equals(conn.contentEncoding, ignoreCase = true)) {
                GZIPInputStream(conn.inputStream)
            } else {
                conn.inputStream
            }
            return BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchApolloState(path: String): JSONObject {
        val html = fetchTextUrl(encodeDwUrl(path))
        val match = APOLLO_REGEX.find(html) ?: return JSONObject()
        return JSONObject(match.groupValues[1])
    }

    private fun stripHtml(raw: String?, keepNewlines: Boolean = false): String {
        if (raw.isNullOrBlank()) return ""
        val withBreaks = if (keepNewlines) {
            raw.replace(NEWLINE_TAG_REGEX, "\n")
        } else {
            raw.replace(NEWLINE_TAG_REGEX, " ")
        }
        val stripped = withBreaks.replace(HTML_TAG_REGEX, "")
        val decoded = Html.fromHtml(stripped, Html.FROM_HTML_MODE_LEGACY).toString().replace('\u00A0', ' ')
        return if (keepNewlines) {
            decoded.lines().map { it.replace(Regex("[ \t]+"), " ").trim() }.filter { it.isNotEmpty() }.joinToString("\n")
        } else {
            decoded.replace(Regex("\\s+"), " ").trim()
        }
    }

    private fun deref(state: JSONObject, item: Any?): JSONObject? {
        if (item !is JSONObject) return null
        val ref = item.optString("__ref", "")
        return if (ref.isNotEmpty()) state.optJSONObject(ref) else item
    }

    private fun resolveImageUrl(state: JSONObject, item: Any?): String? {
        val obj = deref(state, item) ?: return null
        val raw = obj.optString("staticUrl", "").ifEmpty { obj.optString("url", "") }
        if (raw.isEmpty()) return null
        return raw.replace("\${formatId}", "605")
    }

    private fun resolveAudioUrl(state: JSONObject, container: JSONObject?): String? {
        if (container == null) return null
        val audios = container.optJSONArray("audios")
        if (audios != null) {
            for (i in 0 until audios.length()) {
                val aobj = deref(state, audios.opt(i))
                val mp3 = aobj?.optString("mp3Src", "") ?: ""
                if (mp3.isNotEmpty()) return mp3
            }
        }
        val keys = container.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (k.startsWith("contentLinks")) {
                val arr = container.optJSONArray(k) ?: continue
                for (i in 0 until arr.length()) {
                    val cl = deref(state, arr.opt(i)) ?: continue
                    val tgt = deref(state, cl.opt("target")) ?: continue
                    val mp3 = tgt.optString("mp3Src", "")
                    if (mp3.isNotEmpty()) return mp3
                }
            }
        }
        return null
    }

    private fun resolveVideo(state: JSONObject, container: JSONObject?, fallbackTitle: String): JSONObject? {
        if (container == null) return null
        val videos = container.optJSONArray("videos") ?: return null
        for (i in 0 until videos.length()) {
            val vobj = deref(state, videos.opt(i)) ?: continue
            val hls = vobj.optString("hlsVideoSrc", "")
            if (hls.isNotEmpty()) {
                var subUrl: String? = null
                val subs = vobj.optJSONArray("subtitles")
                if (subs != null) {
                    for (j in 0 until subs.length()) {
                        val s = subs.optJSONObject(j)
                        val u = s?.optString("subtitleUrl", "") ?: ""
                        if (u.isNotEmpty()) {
                            subUrl = u
                            break
                        }
                    }
                }
                return JSONObject().apply {
                    put("id", vobj.opt("id")?.toString() ?: "")
                    put("title", vobj.optString("name", "").ifEmpty { fallbackTitle })
                    put("posterUrl", vobj.optString("posterImageUrl", "").ifEmpty { JSONObject.NULL })
                    put("hlsUrl", hls)
                    put("duration", vobj.optString("formattedDuration", ""))
                    put("subtitleUrl", subUrl ?: JSONObject.NULL)
                }
            }
        }
        return null
    }

    fun fetchCourseJson(coursePath: String): String {
        courseCache[coursePath]?.let { return it }
        return try {
            val state = fetchApolloState(coursePath)
            var courseObj: JSONObject? = null
            val keys = state.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                if (k.startsWith("Course:")) {
                    courseObj = state.optJSONObject(k)
                    break
                }
            }

            val lessonsArr = JSONArray()
            var courseTitle = "DW Learn German"
            var courseDesc = ""

            if (courseObj != null) {
                courseTitle = courseObj.optString("name", "").ifEmpty { courseObj.optString("title", "DW Learn German") }
                courseDesc = stripHtml(courseObj.optString("teaser", "").ifEmpty { courseObj.optString("description", "") })

                val orderedIds = mutableListOf<String>()
                val cKeys = courseObj.keys()
                while (cKeys.hasNext()) {
                    val field = cKeys.next()
                    if (field.startsWith("contentLinks")) {
                        val arr = courseObj.optJSONArray(field) ?: continue
                        for (i in 0 until arr.length()) {
                            val cl = deref(state, arr.opt(i)) ?: continue
                            val tid = cl.opt("targetId")?.toString() ?: cl.opt("id")?.toString()
                            if (!tid.isNullOrEmpty()) orderedIds.add(tid)
                        }
                    }
                }

                val seen = HashSet<String>()
                for (tid in orderedIds) {
                    if (seen.contains(tid)) continue
                    val lObj = state.optJSONObject("Lesson:$tid")
                    val clObj = state.optJSONObject("ContentLink:$tid")
                    val namedUrl = lObj?.optString("namedUrl", "")?.ifEmpty { clObj?.optString("namedUrl", "") ?: "" }
                        ?: clObj?.optString("namedUrl", "") ?: ""
                    if (namedUrl.isEmpty()) continue
                    seen.add(tid)

                    var rawName = lObj?.optString("name", "")?.ifEmpty {
                        clObj?.optString("name", "")?.ifEmpty { clObj.optString("title", "") } ?: ""
                    } ?: ""
                    if (rawName.isEmpty()) {
                        val segs = namedUrl.trim('/').split('/')
                        val slug = try {
                            URLDecoder.decode(if (segs.size >= 2) segs[1] else namedUrl, "UTF-8")
                        } catch (_: Exception) {
                            namedUrl
                        }
                        rawName = slug.replace('-', ' ').split(' ').joinToString(" ") { w ->
                            w.replaceFirstChar { it.uppercase() }
                        }
                    }

                    lessonsArr.put(JSONObject().apply {
                        put("id", tid)
                        put("index", lessonsArr.length() + 1)
                        put("title", rawName)
                        put("path", namedUrl)
                        put("dwUrl", UPSTREAM + namedUrl)
                    })
                }
            }

            val result = JSONObject().apply {
                put("coursePath", coursePath)
                put("courseTitle", courseTitle)
                put("courseDescription", courseDesc)
                put("lessonCount", lessonsArr.length())
                put("lessons", lessonsArr)
                put("fetchedAt", System.currentTimeMillis())
            }.toString()

            if (lessonsArr.length() > 0) courseCache[coursePath] = result
            result
        } catch (e: Exception) {
            JSONObject().apply {
                put("error", e.message ?: "无法连接 DW 官网，请检查手机网络")
                put("lessons", JSONArray())
            }.toString()
        }
    }

    private fun parseSingleExercise(exPath: String): Pair<JSONObject?, List<JSONObject>> {
        val state = try {
            fetchApolloState(exPath)
        } catch (_: Exception) {
            return null to emptyList()
        }

        var ex: JSONObject? = null
        val keys = state.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (k.startsWith("Exercise:")) {
                ex = state.optJSONObject(k)
                break
            }
        }
        if (ex == null) return null to emptyList()

        val exTitle = stripHtml(ex.optString("name", ""))
        val exDesc = stripHtml(ex.optString("description", ""))
        val exAudio = resolveAudioUrl(state, ex)
        var exImage = resolveImageUrl(state, ex.opt("mainContentImage"))
        if (exImage == null) {
            val imgs = ex.optJSONArray("images")
            if (imgs != null && imgs.length() > 0) exImage = resolveImageUrl(state, imgs.opt(0))
        }
        val exVideo = resolveVideo(state, ex, exTitle)

        val cards = mutableListOf<JSONObject>()
        val inqs = ex.optJSONArray("inquiries") ?: return exVideo to cards

        for (i in 0 until inqs.length()) {
            val inq = deref(state, inqs.opt(i)) ?: continue
            val inqId = inq.opt("id")?.toString() ?: cards.size.toString()
            val inqType = inq.optString("inquiryType", "")
            val selType = inq.optString("selectionType", "")
            val mediaType = inq.optString("mediaType", "")
            val sortingType = inq.optString("sortingType", "")
            val clozeLayout = inq.optString("clozeLayoutType", "")
            val prompt = stripHtml(inq.optString("inquiryText", "")).ifEmpty { exTitle }
            val tip = stripHtml(inq.optString("inquiryDescription", ""))
            val inqAudio = resolveAudioUrl(state, inq) ?: exAudio
            val inqImage = resolveImageUrl(state, inq.opt("mainContentImage")) ?: exImage
            val inqVideo = resolveVideo(state, inq, exTitle) ?: exVideo

            val subInqs = mutableListOf<JSONObject>()
            val sArr = inq.optJSONArray("subInquiries")
            if (sArr != null) {
                for (j in 0 until sArr.length()) {
                    deref(state, sArr.opt(j))?.let { subInqs.add(it) }
                }
            }
            subInqs.sortBy { it.optInt("order", 0) }

            // 1. ASSOCIATION / DIRECT -> Matching pairs
            if (inqType == "ASSOCIATION" && selType == "DIRECT" && subInqs.size >= 2) {
                val pairs = JSONArray()
                for (sub in subInqs) {
                    val leftText = stripHtml(sub.optString("inquiryText", ""))
                    val leftImg = resolveImageUrl(state, sub.optJSONArray("images")?.opt(0))
                    val alts = sub.optJSONArray("alternatives") ?: continue
                    if (alts.length() == 0) continue
                    val aobj = deref(state, alts.opt(0)) ?: continue
                    val rightImg = resolveImageUrl(state, aobj.optJSONArray("images")?.opt(0))
                    var rightText = stripHtml(aobj.optString("alternativeText", ""))
                    if (rightImg != null && rightText.startsWith("Deutschkurse")) rightText = ""
                    if (leftText.isNotEmpty() || leftImg != null) {
                        pairs.put(JSONObject().apply {
                            put("id", sub.opt("id")?.toString() ?: pairs.length().toString())
                            put("leftText", leftText)
                            put("leftImageUrl", leftImg ?: JSONObject.NULL)
                            put("rightText", rightText)
                            put("rightImageUrl", rightImg ?: JSONObject.NULL)
                        })
                    }
                }
                if (pairs.length() >= 2) {
                    cards.add(JSONObject().apply {
                        put("id", "dw-$inqId")
                        put("exerciseTitle", exTitle)
                        put("kind", "matching")
                        put("prompt", prompt.ifEmpty { "配对正确内容" })
                        put("instruction", exDesc)
                        put("audioUrl", inqAudio ?: JSONObject.NULL)
                        put("video", inqVideo ?: JSONObject.NULL)
                        put("tip", tip)
                        put("pairs", pairs)
                    })
                }
                continue
            }

            // 2. ASSOCIATION / SINGLE or MULTIPLE -> Image or Text choice
            if (inqType == "ASSOCIATION") {
                val targets = if (subInqs.isNotEmpty()) subInqs else listOf(inq)
                for ((sIdx, sub) in targets.withIndex()) {
                    val subPrompt = stripHtml(sub.optString("inquiryText", "")).ifEmpty { prompt }
                    val subImg = resolveImageUrl(state, sub.optJSONArray("images")?.opt(0)) ?: inqImage
                    val options = JSONArray()
                    var correctCount = 0
                    var anyImage = mediaType == "IMAGE"
                    val alts = sub.optJSONArray("alternatives")
                    if (alts != null) {
                        for (j in 0 until alts.length()) {
                            val aobj = deref(state, alts.opt(j)) ?: continue
                            val aImg = resolveImageUrl(state, aobj.optJSONArray("images")?.opt(0))
                            if (aImg != null) anyImage = true
                            var aText = stripHtml(aobj.optString("alternativeText", ""))
                            if (aImg != null && aText.startsWith("Deutschkurse")) aText = ""
                            val isCorrect = aobj.optBoolean("isCorrect", false)
                            if (isCorrect) correctCount++
                            options.put(JSONObject().apply {
                                put("id", aobj.opt("id")?.toString() ?: j.toString())
                                put("label", aText)
                                put("imageUrl", aImg ?: JSONObject.NULL)
                                put("isCorrect", isCorrect)
                            })
                        }
                    }
                    if (options.length() >= 2 && correctCount > 0) {
                        cards.add(JSONObject().apply {
                            put("id", "dw-$inqId-$sIdx")
                            put("exerciseTitle", exTitle)
                            put("kind", if (anyImage) "image-choice" else "text-choice")
                            put("prompt", subPrompt.ifEmpty { exTitle })
                            put("instruction", if (sIdx == 0) exDesc else "")
                            put("audioUrl", inqAudio ?: JSONObject.NULL)
                            put("imageUrl", subImg ?: JSONObject.NULL)
                            put("video", inqVideo ?: JSONObject.NULL)
                            put("multiSelect", selType == "MULTIPLE" || correctCount > 1)
                            put("tip", tip)
                            put("options", options)
                        })
                    }
                }
                continue
            }

            // 3. CLOZE -> Continuous multi-blank OR single-sentence
            if (inqType == "CLOZE") {
                val parentTextRaw = stripHtml(inq.optString("text", ""), keepNewlines = true)
                val isContinuous = clozeLayout == "CONTINUOUS_TEXT" || BLANK_TOKEN_REGEX.containsMatchIn(parentTextRaw)

                if (isContinuous && parentTextRaw.isNotEmpty() && BLANK_TOKEN_REGEX.containsMatchIn(parentTextRaw) && subInqs.isNotEmpty()) {
                    val template = BLANK_TOKEN_REGEX.replace(parentTextRaw, "{{BLANK}}")
                    val blankCount = template.split("{{BLANK}}").size - 1
                    val blanks = JSONArray()
                    val wordBank = JSONArray()
                    var clozeMode = "typing"

                    for (sub in subInqs.take(blankCount)) {
                        val ctype = sub.optString("clozeType", "").uppercase()
                        if (ctype == "CHOOSE" || ctype == "PULLDOWN") clozeMode = "word-bank"
                        val accepted = JSONArray()
                        val fallback = mutableListOf<String>()
                        val alts = sub.optJSONArray("alternatives")
                        if (alts != null) {
                            for (j in 0 until alts.length()) {
                                val aobj = deref(state, alts.opt(j)) ?: continue
                                val txt = stripHtml(aobj.optString("alternativeText", ""))
                                if (txt.isNotEmpty()) {
                                    fallback.add(txt)
                                    wordBank.put(txt)
                                    if (aobj.optBoolean("isCorrect", true)) accepted.put(txt)
                                }
                            }
                        }
                        if (accepted.length() == 0 && fallback.isNotEmpty()) accepted.put(fallback[0])
                        if (accepted.length() > 0) {
                            blanks.put(JSONObject().apply { put("accepted", accepted) })
                        }
                    }

                    val parentAlts = inq.optJSONArray("alternatives")
                    if (parentAlts != null) {
                        for (j in 0 until parentAlts.length()) {
                            val txt = stripHtml(deref(state, parentAlts.opt(j))?.optString("alternativeText", ""))
                            if (txt.isNotEmpty()) wordBank.put(txt)
                        }
                    }

                    if (blanks.length() == blankCount && blankCount > 0) {
                        cards.add(JSONObject().apply {
                            put("id", "dw-$inqId")
                            put("exerciseTitle", exTitle)
                            put("kind", "cloze")
                            put("prompt", prompt.ifEmpty { exTitle })
                            put("instruction", exDesc)
                            put("template", template)
                            put("blanks", blanks)
                            put("wordBank", if (clozeMode == "word-bank") wordBank else JSONArray())
                            put("mode", clozeMode)
                            put("audioUrl", inqAudio ?: JSONObject.NULL)
                            put("imageUrl", inqImage ?: JSONObject.NULL)
                            put("video", inqVideo ?: JSONObject.NULL)
                            put("tip", tip)
                        })
                    }
                } else {
                    val targets = if (subInqs.isNotEmpty()) subInqs else listOf(inq)
                    for ((sIdx, sub) in targets.withIndex()) {
                        val rawSent = stripHtml(sub.optString("inquiryText", ""), keepNewlines = true)
                        if (rawSent.isEmpty() || rawSent == "CONTINUOUS_TEXT" || !BLANK_TOKEN_REGEX.containsMatchIn(rawSent)) continue
                        val template = BLANK_TOKEN_REGEX.replace(rawSent, "{{BLANK}}")
                        val ctype = sub.optString("clozeType", "").uppercase()
                        val alts = sub.optJSONArray("alternatives") ?: continue
                        val accepted = JSONArray()
                        val bank = JSONArray()
                        for (j in 0 until alts.length()) {
                            val aobj = deref(state, alts.opt(j)) ?: continue
                            val txt = stripHtml(aobj.optString("alternativeText", ""))
                            if (txt.isNotEmpty()) {
                                bank.put(txt)
                                if (aobj.optBoolean("isCorrect", alts.length() == 1)) accepted.put(txt)
                            }
                        }
                        if (accepted.length() == 0) continue
                        val mode = if (ctype == "WRITING" || ctype == "FREETEXT" || bank.length() == 1) "typing" else "word-bank"
                        cards.add(JSONObject().apply {
                            put("id", "dw-$inqId-$sIdx")
                            put("exerciseTitle", exTitle)
                            put("kind", "cloze")
                            put("prompt", prompt.ifEmpty { exTitle })
                            put("instruction", if (sIdx == 0) exDesc else "")
                            put("template", template)
                            put("blanks", JSONArray().put(JSONObject().apply { put("accepted", accepted) }))
                            put("wordBank", if (mode == "word-bank") bank else JSONArray())
                            put("mode", mode)
                            put("audioUrl", inqAudio ?: JSONObject.NULL)
                            put("imageUrl", inqImage ?: JSONObject.NULL)
                            put("video", inqVideo ?: JSONObject.NULL)
                            put("tip", tip)
                        })
                    }
                }
                continue
            }

            // 4. SORTING -> Normal dialogue OR Merge letter spelling
            if (inqType == "SORTING") {
                val items = JSONArray()
                val alts = inq.optJSONArray("alternatives")
                var allShort = true
                if (alts != null) {
                    for (j in 0 until alts.length()) {
                        val aobj = deref(state, alts.opt(j)) ?: continue
                        val txt = stripHtml(aobj.optString("alternativeText", ""))
                        if (txt.isNotEmpty()) {
                            if (txt.length > 3) allShort = false
                            items.put(JSONObject().apply {
                                put("id", aobj.opt("id")?.toString() ?: j.toString())
                                put("text", txt)
                                put("correctOrder", aobj.optInt("order", j + 1))
                            })
                        }
                    }
                }
                if (items.length() >= 2) {
                    val isMerge = sortingType == "MERGE" || allShort
                    cards.add(JSONObject().apply {
                        put("id", "dw-$inqId")
                        put("exerciseTitle", exTitle)
                        put("kind", "sorting")
                        put("mergeMode", isMerge)
                        put("prompt", prompt.ifEmpty { if (isMerge) "拼出正确德语单词" else "按正确顺序排列德语句子" })
                        put("instruction", exDesc)
                        put("audioUrl", inqAudio ?: JSONObject.NULL)
                        put("imageUrl", inqImage ?: JSONObject.NULL)
                        put("video", inqVideo ?: JSONObject.NULL)
                        put("tip", tip)
                        put("items", items)
                    })
                }
                continue
            }

            // 5. DICTATION
            if (inqType == "DICTATION") {
                val expected = stripHtml(inq.optString("text", ""))
                if (expected.isNotEmpty()) {
                    cards.add(JSONObject().apply {
                        put("id", "dw-$inqId")
                        put("exerciseTitle", exTitle)
                        put("kind", "dictation")
                        put("prompt", exTitle.ifEmpty { "听德语原声，写出你听到的句子" })
                        put("hint", if (prompt != exTitle) prompt else "")
                        put("instruction", exDesc.ifEmpty { "点击蓝喇叭听标准德语原声，输入听到的德语内容" })
                        put("expected", expected)
                        put("audioUrl", inqAudio ?: JSONObject.NULL)
                        put("video", inqVideo ?: JSONObject.NULL)
                        put("tip", tip)
                    })
                }
                continue
            }

            // 6. REPEAT
            if (inqType == "REPEAT") {
                val phrases = subInqs.map { stripHtml(it.optString("inquiryText", "")) }.filter { it.isNotEmpty() }
                val finalPhrase = if (phrases.isNotEmpty()) phrases.take(2).joinToString(" / ") else prompt
                if (finalPhrase.isNotEmpty()) {
                    cards.add(JSONObject().apply {
                        put("id", "dw-$inqId")
                        put("exerciseTitle", exTitle)
                        put("kind", "repeat")
                        put("prompt", exTitle.ifEmpty { "听德语并跟读" })
                        put("instruction", exDesc.ifEmpty { "点击喇叭听标准德语发音，大声跟读一遍" })
                        put("phrase", finalPhrase)
                        put("audioUrl", inqAudio ?: JSONObject.NULL)
                        put("imageUrl", inqImage ?: JSONObject.NULL)
                        put("video", inqVideo ?: JSONObject.NULL)
                        put("tip", tip)
                    })
                }
            }
        }
        return exVideo to cards
    }

    fun fetchLessonJson(lessonPath: String): String {
        lessonCache[lessonPath]?.let { return it }
        return try {
            val state = fetchApolloState(lessonPath)
            var lessonObj = JSONObject()
            val vocabArr = JSONArray()

            val keys = state.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val v = state.optJSONObject(k) ?: continue
                if (k.startsWith("Lesson:")) {
                    lessonObj = v
                } else if (k.startsWith("Knowledge:") && v.optString("knowledgeType") == "VOCABULARY") {
                    val word = stripHtml(v.optString("shortTitle", "").ifEmpty { v.optString("name", "") })
                    if (word.isNotEmpty() && vocabArr.length() < 30) {
                        vocabArr.put(JSONObject().apply {
                            put("german", word)
                            put("meaning", stripHtml(v.optString("text", "")))
                            put("audioUrl", resolveAudioUrl(state, v) ?: JSONObject.NULL)
                        })
                    }
                }
            }

            val exPaths = mutableListOf<String>()
            val parts = lessonObj.optJSONArray("overviewParts")
            if (parts != null) {
                for (i in 0 until parts.length()) {
                    val part = parts.optJSONObject(i) ?: continue
                    if (part.optString("lessonPart") != "EXERCISE") continue
                    val tgt = part.optJSONObject("target") ?: continue
                    val tKeys = tgt.keys()
                    while (tKeys.hasNext()) {
                        val tk = tKeys.next()
                        if (tk.startsWith("namedUrl")) {
                            val p = tgt.optString(tk, "")
                            if (p.isNotEmpty() && !exPaths.contains(p)) exPaths.add(p)
                            break
                        }
                    }
                }
            }

            val futures = exPaths.take(14).map { ep -> pool.submit(Callable { parseSingleExercise(ep) }) }
            var firstVideo: JSONObject? = null
            val questions = JSONArray()
            for (f in futures) {
                val (vid, cards) = try {
                    f.get()
                } catch (_: Exception) {
                    null to emptyList()
                }
                if (vid != null && firstVideo == null) firstVideo = vid
                for (c in cards.take(2)) {
                    if (questions.length() < 15) questions.put(c)
                }
            }

            val result = JSONObject().apply {
                put("lessonId", lessonObj.opt("id")?.toString() ?: "")
                put("lessonPath", lessonPath)
                put("title", lessonObj.optString("name", "DW Lesson"))
                put("dwUrl", UPSTREAM + lessonPath)
                put("video", firstVideo ?: JSONObject.NULL)
                put("totalExercisePages", exPaths.size)
                put("questionCount", questions.length())
                put("questions", questions)
                put("vocab", vocabArr)
                put("fetchedAt", System.currentTimeMillis())
            }.toString()

            if (questions.length() > 0) lessonCache[lessonPath] = result
            result
        } catch (e: Exception) {
            JSONObject().apply {
                put("error", e.message ?: "无法加载本课真题，请检查网络连接")
                put("questions", JSONArray())
            }.toString()
        }
    }
}
