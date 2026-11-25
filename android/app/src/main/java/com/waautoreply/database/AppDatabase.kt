package com.waautoreply.database

import android.content.Context
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import java.util.concurrent.Executors

@Entity(tableName = "reply_rules")
data class ReplyRule(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val mode: String,
    @ColumnInfo(name = "match_text") val trigger: String,
    val reply: String,
    val enabled: Boolean,
    @ColumnInfo(defaultValue = "'direct'") val chatScope: String = "direct",
    val senderName: String? = null,
    val groupName: String? = null,
    val startTime: String? = null,
    val endTime: String? = null,
    @ColumnInfo(defaultValue = "0") val useVariables: Boolean = false,
)

@Entity(tableName = "reply_history")
data class ReplyRecord(
    @PrimaryKey val fingerprint: String,
    val packageName: String,
    val ruleId: Long,
    val dispatchedAt: Long,
    val dispatched: Boolean = false,
)

@Dao
interface RuleDao {
    @Query("SELECT * FROM reply_rules ORDER BY id")
    fun rules(): List<ReplyRule>

    @Query("SELECT * FROM reply_rules WHERE enabled = 1 ORDER BY id")
    fun enabledRules(): List<ReplyRule>

    @Insert
    fun insert(rule: ReplyRule): Long

    @Update
    fun update(rule: ReplyRule): Int

    @Query("DELETE FROM reply_rules WHERE id = :id")
    fun delete(id: Long): Int

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    fun claim(record: ReplyRecord): Long

    @Query("UPDATE reply_history SET dispatched = 1 WHERE fingerprint = :fingerprint")
    fun markDispatched(fingerprint: String)

    @Query("DELETE FROM reply_history WHERE fingerprint = :fingerprint AND dispatched = 0")
    fun release(fingerprint: String)

    @Query("SELECT * FROM reply_history WHERE dispatched = 1 ORDER BY dispatchedAt DESC LIMIT 100")
    fun history(): List<ReplyRecord>

    @Query("DELETE FROM reply_history WHERE dispatchedAt < :cutoff")
    fun pruneHistory(cutoff: Long)
}

@Database(entities = [ReplyRule::class, ReplyRecord::class], version = 2, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun rules(): RuleDao

    companion object {
        val worker = Executors.newSingleThreadExecutor()

        private val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN chatScope TEXT NOT NULL DEFAULT 'direct'")
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN senderName TEXT")
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN groupName TEXT")
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN startTime TEXT")
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN endTime TEXT")
                db.execSQL("ALTER TABLE reply_rules ADD COLUMN useVariables INTEGER NOT NULL DEFAULT 0")
            }
        }

        @Volatile
        private var instance: AppDatabase? = null

        fun get(context: Context): AppDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(
                context.applicationContext, AppDatabase::class.java, "auto-reply.db",
            ).addMigrations(MIGRATION_1_2).addCallback(object : Callback() {
                override fun onCreate(db: SupportSQLiteDatabase) {
                    db.execSQL(
                        "INSERT INTO reply_rules (mode, match_text, reply, enabled) VALUES (?, ?, ?, ?)",
                        arrayOf<Any>("exact", "TEST123", "Auto reply is working!", 1),
                    )
                }
            }).build().also { instance = it }
        }
    }
}
