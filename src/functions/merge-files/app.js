const { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const csv = require("csv-parser");
const { format } = require("@fast-csv/format");

const s3Client = new S3Client({});
const outputBucket = process.env.OUTPUT_S3_BUCKET;

/**
 * Merges multiple CSV files from S3 into a single file,
 * writes it back to S3, and cleans up the temporary files.
 */
exports.handler = async (event) => {
    const tempFiles = event;

    if (!tempFiles || tempFiles.length === 0) {
        return { status: "No temporary files to merge." };
    }

    if (!outputBucket) {
        throw new Error("Missing environment variable: OUTPUT_S3_BUCKET");
    }

    const allRecords = [];

    // Read and parse all temporary CSV files
    for (const fileInfo of tempFiles) {
        const getCommand = new GetObjectCommand({
            Bucket: fileInfo.bucket,
            Key: fileInfo.key,
        });
        const response = await s3Client.send(getCommand);

        const records = await new Promise((resolve, reject) => {
            const parsedRecords = [];
            response.Body.pipe(csv())
                .on("data", (data) => parsedRecords.push(data))
                .on("end", () => resolve(parsedRecords))
                .on("error", (error) => reject(error));
        });
        allRecords.push(...records);
    }

    // Write the final merged data to a new CSV file
    const finalKey = `output/final-merged-file.csv`;
    const csvStream = format({ headers: true });
    const chunks = [];
    for (const chunk of csvStream) {
        chunks.push(chunk);
    }
    allRecords.forEach(item => csvStream.write(item));
    csvStream.end();

    const finalCsvString = await new Promise((resolve, reject) => {
        const data = [];
        csvStream.on('data', (chunk) => data.push(chunk));
        csvStream.on('end', () => resolve(Buffer.concat(data).toString('utf-8')));
        csvStream.on('error', (err) => reject(err));
    });

    const putCommand = new PutObjectCommand({
        Bucket: outputBucket,
        Key: finalKey,
        Body: finalCsvString,
    });
    await s3Client.send(putCommand);

    // Clean up the temporary files
    for (const fileInfo of tempFiles) {
        const deleteCommand = new DeleteObjectCommand({
            Bucket: fileInfo.bucket,
            Key: fileInfo.key,
        });
        await s3Client.send(deleteCommand);
    }

    return {
        bucket: outputBucket,
        key: finalKey,
    };
};