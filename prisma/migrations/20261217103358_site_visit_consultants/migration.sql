-- CreateTable
CREATE TABLE "_AssessmentSiteConsultant" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_AssessmentSiteConsultant_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_AssessmentSiteConsultant_B_index" ON "_AssessmentSiteConsultant"("B");

-- AddForeignKey
ALTER TABLE "_AssessmentSiteConsultant" ADD CONSTRAINT "_AssessmentSiteConsultant_A_fkey" FOREIGN KEY ("A") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AssessmentSiteConsultant" ADD CONSTRAINT "_AssessmentSiteConsultant_B_fkey" FOREIGN KEY ("B") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
