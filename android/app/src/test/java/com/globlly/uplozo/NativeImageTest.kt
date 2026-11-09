package com.globlly.uplozo

import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class NativeImageTest {
    @Test fun exactSizeIsUsedAsIs() {
        // org.json is stubbed in plain JVM tests (returnDefaultValues), so pass null rules and test the pure parts.
        assertArrayEquals(intArrayOf(4000, 3000), NativeImage.target(4000, 3000, null, null))
    }

    @Test fun kbBudgetShrinksBigPhotos() {
        val t = NativeImage.target(4000, 3000, null, 50 * 1024)
        assert(t[0] * t[1] <= (50 * 1024 / 0.3).toInt() + 4000) { "too many pixels for 50 KB: ${t.toList()}" }
    }

    @Test fun padReachesTheMinimumAndKeepsJfifFirst() {
        val jfif = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0xE0.toByte(), 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF.toByte(), 0xD9.toByte())
        val out = NativeImage.pad(jfif, 2000)
        assertEquals(2000, out.size)
        assertEquals(0xE0.toByte(), out[3])          // JFIF still first
        assertEquals(0xFE.toByte(), out[21])         // padding right after it
        assertEquals(0xD9.toByte(), out.last())
    }
}
