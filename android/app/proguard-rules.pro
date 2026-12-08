# LiquidOS ONE R8 / ProGuard Rules for Play Store .aab Release
-keep class com.liquidos.one.** { *; }
-keep class com.liquidos.substrate.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile
-keepattributes SourceFile,LineNumberTable
